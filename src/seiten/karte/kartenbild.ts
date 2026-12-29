// Die Karte selbst: MapLibre mit dem eigenen Kartengrund, die Fahrzeuge in einer eigenen Fläche darüber, das Laden der Kacheln und
// die Schleife, die in jedem Bild die Lage rechnet. Wird erst auf der Seite /karte geladen (MapLibre ist groß).

import { Map as Karte, addProtocol, setWorkerUrl, type ErrorEvent, type FitBoundsOptions, type GeoJSONSource, type PaddingOptions, type PointLike } from "maplibre-gl";
import { Protocol } from "pmtiles";
import "maplibre-gl/dist/maplibre-gl.css";
import arbeiter from "maplibre-gl/dist/maplibre-gl-worker.mjs?url";
import { Flotte, type Kachelantwort } from "./flotte.ts";
import { Lader, type HoleKachel, type Laderzustand } from "./lader.ts";
import { STUFEN, breiteAus, dekodiere, kachelnFuer, laengeAus, mercatorX, mercatorY } from "./kacheln.ts";
import { baueZeichner, matrixEbene, rgb, schriftAuf, type Matrix, type Zeichnerfarben } from "./zeichner.ts";
import { TREFFBAR, WEGE_BIS, ausfallPunkte, faerbe, farbenDerSeite, haltePunkte, linieAus, punkte, sammlung, stil, wegeGeoJSON, zellenGeoJSON } from "./grundkarte.ts";
import { Kachelspeicher, haltstufe, type Ebene } from "./ebenen.ts";
import { Schilder } from "./schilder.ts";
import { ladeZeichen } from "./zeichen.ts";
import { QUELLE } from "./grund/ebenen.ts";
import type { Fahrzeugklasse } from "@oepnvnet/style";
import type { Aufzug, Ebenenkonfig, Fahrzeugdetail, Fahrzeugkachel, Kachelbaustelle, Kartenfahrzeug, Kartenlinie, Kartenstufe, Leihfahrzeug, Warnung } from "../../lib/antworten.ts";
import type { Holen } from "../../lib/daten.ts";
import type { Kartenansicht, Punkt } from "./adresse.ts";

setWorkerUrl(arbeiter);
// Der Kartengrund ist eine PMTiles-Datei: MapLibre liest die Kacheln daraus mit Range-Anfragen an oepnv.net
addProtocol("pmtiles", new Protocol().tile);

/** Südwesten und Nordosten eines Ausschnitts. */
type Eckpunkte = [Punkt, Punkt];

/** Deutschland mit etwas Rand, für die erste Ansicht */
export const DEUTSCHLAND: Eckpunkte = [[5.6, 47.2], [15.3, 55.1]];
// Weiter weg hat die Karte nichts zu zeigen: Bis Zoom 7 reicht der Kartengrund von Irland bis Weißrussland, näher
// heran von Amsterdam bis Wien und von Basel bis Kopenhagen (deploy/karte/kartengrund.sh im Server)
export const GRENZEN: Eckpunkte = [[-8, 42], [28, 60]];
/** Nah dran: Die Kacheln reichen bis Zoom 14, bis hier vergrößert MapLibre sie scharf */
export const ZOOM_MAX = 17;
type Uhr = ReturnType<typeof setInterval> | undefined;

/** Bei weniger Bewegung rückt die Karte die Fahrzeuge so oft weiter, in Millisekunden */
export const STUFENTAKT_MS = 5000;
/** Höchstens so viele Wege zeichnet die Karte als Linien hinter den Fahrzeugen */
export const WEGE_MAX = 6000;
/** So weit (Bildpunkte) um ein Fahrzeug trifft ein Klick oder Tippen */
const TREFFER_PX = 14;
/** So viele Bildpunkte bleiben zwischen der Tafel und dem, was jemand angetippt hat. */
const LUFT = 48;
/** Punkte, die so nah beieinander liegen, verdecken sich: ein Klick kann nicht wissen, welcher gemeint ist */
const VERDECKT_PX = 6;
/** Ab hier werden aus Punkten Schilder mit der Linie, mit gewählter Linie schon weiter draußen; so weit reicht der Übergang */
const SCHILD_AB = 13.3, SCHILD_AB_LINIE = 7, SCHILD_UEBERGANG = 0.15;
/** So oft fragt die Karte ihre Ebenen neu, in Millisekunden; Halte ändern sich nur mit dem Fahrplan */
const EBENEN_TAKT_MS = 60_000, HALTE_HALTBAR_MS = 3_600_000;

/** Was auf der Karte steht und kein Fahrzeug ist. */
export type Stelle =
  | { art: "halt"; name: string; ausfall?: string; lon: number; lat: number }
  | { art: "aufzuege"; anlagen: Aufzug[]; lon: number; lat: number }
  | { art: "baustelle"; baustelle: Kachelbaustelle; lon: number; lat: number }
  | { art: "leihen"; fahrzeug: Leihfahrzeug; lon: number; lat: number }
  | { art: "warnungen"; warnungen: Warnung[]; lon: number; lat: number };
/** Woran es liegt, wenn eine Ebene, die an ist, nichts zeigt. */
export interface Ebenenstand { fehlt: Ebene[]; zuWeit: Ebene[] }

type KachelText = `${number}/${number}/${number}`;
/** Die schwerste Warnung liegt oben. */
const schwereRang = (w: Warnung) => ["Unknown", "Minor", "Moderate", "Severe", "Extreme"].indexOf(w.schwere);

/** Zahlen zum laufenden Stand; gezaehlt: Fahrzeuge, die bei diesem Zoom nur als Fleck stehen. */
export interface Kartenstand { stand: number; naechster: number; fahrzeuge: number; gezaehlt: number; stufe: Kartenstufe | null }
/** Was die Karte meldet, je Ereignis mit seinem Wert. */
export type Melde = (...ereignis:
  | [art: "zustand", wert: { zustand: Laderzustand; satz: string; stufe?: Kartenstufe | null }]
  | [art: "bewegt", wert: { lon: number; lat: number; zoom: number; verschoben: boolean }]
  | [art: "gewaehlt" | "gewaehlt-neu", wert: Kartenfahrzeug | null]
  | [art: "mehrere", wert: Kartenfahrzeug[]]
  | [art: "zeige", wert: { daten: Kartenfahrzeug; weitere: number } | { text: string; ausfall?: string } | null]
  | [art: "stelle", wert: Stelle]
  | [art: "ebenen", wert: Ebenenstand]
  | [art: "stand", wert: Kartenstand]
  | [art: "linienfahrzeuge", wert: Kartenfahrzeug[] | null]
  | [art: "grund", wert: "da" | "fehlt"]) => void;
interface Kartenoptionen {
  kacheln: string | null; ansicht: Pick<Kartenansicht, "mitte" | "zoom"> | null; stufen: Kartenstufe[] | null; hole: HoleKachel; klassen: Fahrzeugklasse[]; weniger: boolean; melde: Melde;
  /** Welche Ebenen an sind, und was der Server davon hat (null: ältere Server). frage: hole() aus lib/daten.ts. */
  ebenen: Ebene[]; ebenenkonfig: Ebenenkonfig | null; frage: Holen;
}
export type Kartenbild = ReturnType<typeof baueKarte>;

/**
 * Baut die Karte in behaelter. kacheln: Adresse des Kartengrunds (pmtiles://…) oder null. ansicht: { mitte, zoom }
 * aus der Adresse oder null. melde(ereignis, wert): "zustand" (Lader), "bewegt" ({ lon, lat, zoom, verschoben }),
 * "gewaehlt" (Fahrzeug oder null), "mehrere" (ein Klick traf mehrere übereinander), "zeige" (Fahrzeug unter dem Zeiger
 * und wie viele es verdeckt, oder null), "stand" (Zahlen), "grund"
 * ("da" oder "fehlt": ob der Kartengrund lädt).
 */
export function baueKarte(behaelter: HTMLElement, { kacheln, ansicht, stufen, hole, klassen, weniger, melde, ebenen, ebenenkonfig, frage }: Kartenoptionen) {
  // Ohne Stufen (der Server liefert noch keine Fahrzeuge) zeigt die Karte nur ihren Grund und fragt nichts
  const ohneFahrzeuge = !stufen?.length;
  let farben = farbenDerSeite();
  const flotte = new Flotte();
  const lader = new Lader({ hole, stufen: ohneFahrzeuge ? STUFEN : stufen! });
  let gezeigteKlassen = klassen;
  let wenigerBewegung = weniger;
  let laufend: AbortController | null = null, zuletztGeladen: Awaited<ReturnType<Lader["lade"]>> = null, schleife = 0;
  let stufenUhr: Uhr, pruefUhr: Uhr, ebenenUhr: Uhr, sichtbar = !document.hidden;
  let bezug: [number, number] = [0.5, 0.5];
  let zuletztGerechnet = 0, seitRechnen = 0;
  let verschoben = Boolean(ansicht?.mitte);

  const karte = new Karte({
    container: behaelter,
    style: stil(kacheln, farben),
    ...(ansicht?.mitte ? { center: ansicht.mitte, zoom: ansicht.zoom ?? 10 } : { bounds: DEUTSCHLAND, fitBoundsOptions: { padding: 16 } }),
    maxBounds: GRENZEN,
    minZoom: 4,
    maxZoom: ZOOM_MAX,
    dragRotate: false,
    pitchWithRotate: false,
    touchPitch: false,
    renderWorldCopies: false,
    attributionControl: false,
    // Namen neu setzen höchstens alle 300 ms (bei 0 rechnet MapLibre es in jedem Bild, und die Fahrzeuge lassen die
    // Karte in jedem Bild neu zeichnen); neue Namen blenden in dieser Zeit ein, statt aufzuspringen
    fadeDuration: 300,
    locale: { "ScrollZoomBlocker.CtrlMessage": "Zum Zoomen Strg gedrückt halten und scrollen" },
  });
  karte.getCanvas().setAttribute("aria-label", "Karte mit jedem Bus und jeder Bahn, die gerade fährt");
  karte.touchZoomRotate.disableRotation();
  karte.keyboard.disableRotation();

  const farbenFuerZeichner = (stufen = [farben.gut, farben.zaeh, farben.schlecht, farben.tinte3].map(rgb)): Zeichnerfarben => ({ stufen, schrift: stufen.map(schriftAuf), grund: rgb(farben.grund), tinte: rgb(farben.tinte) });
  let zeichnerFarben = farbenFuerZeichner();
  const flaeche = document.createElement("canvas");
  Object.assign(flaeche.style, { position: "absolute", inset: "0", width: "100%", height: "100%", pointerEvents: "none" });
  const zeichner = baueZeichner(flaeche, flotte, {
    farben: () => zeichnerFarben,
    // Kleiner weit draußen, größer nah dran
    groesse: () => Math.min(1.7, Math.max(0.6, 0.75 + (karte.getZoom() - 5) * 0.12)),
    schild: () => schildstufe(),
  });
  const schildstufe = () => Math.min(1, Math.max(0, (karte.getZoom() - (flotte.nur ? SCHILD_AB_LINIE : SCHILD_AB)) / SCHILD_UEBERGANG));
  const schilder = new Schilder();
  flotte.schilder = schilder;
  // Bis Poppins da ist, stünde eine Ersatzschrift auf den Schildern
  document.fonts?.load("600 23px Poppins").then(() => { schilder.neu(); flotte.frischeAuf(); }, () => {});
  karte.getCanvasContainer().append(flaeche);
  const passeFlaeche = () => { const c = karte.getCanvas(); if (flaeche.width !== c.width) flaeche.width = c.width; if (flaeche.height !== c.height) flaeche.height = c.height; };

  /** Rechnet, wo jedes Fahrzeug gerade ist, und gibt den Punkt zurück, auf den sich die Lagen beziehen. */
  function rechneLage() {
    // Der Bezugspunkt folgt der Mitte nur in großen Schritten: Jeder Wechsel schreibt alle Lagen neu
    const c = karte.getCenter();
    const cx = mercatorX(c.lng), cy = mercatorY(c.lat), schritt = 0.25 / 2 ** karte.getZoom();
    if (Math.abs(cx - bezug[0]) > schritt || Math.abs(cy - bezug[1]) > schritt) bezug = [cx, cy];
    const jetzt = Date.now();
    // Bei weniger Bewegung nur in Stufen weiter
    // Solange jemand die Karte zieht, genügt jedes dritte Bild: Die Fahrzeuge sitzen auch dazwischen fest auf der Straße
    if (karte.isMoving() && flotte.version === zuletztVersion && ++seitRechnen % 3) {
      if (bezug[0] !== flotte.mx || bezug[1] !== flotte.my) { flotte.mx = bezug[0]; flotte.my = bezug[1]; flotte.verschiebe(bezug[0], bezug[1]); }
      return bezug;
    }
    if (!wenigerBewegung || jetzt - zuletztGerechnet >= STUFENTAKT_MS - 50 || flotte.version !== zuletztVersion) {
      const b = karte.getBounds();
      const rand = 0.2 * (mercatorX(b.getEast()) - mercatorX(b.getWest()));
      flotte.rechne(jetzt, { mx: bezug[0], my: bezug[1], sanft: !wenigerBewegung, bereich: [mercatorX(b.getWest()) - rand, mercatorY(b.getNorth()) - rand, mercatorX(b.getEast()) + rand, mercatorY(b.getSouth()) + rand] });
      zuletztGerechnet = jetzt;
      zuletztVersion = flotte.version;
    } else {
      flotte.verschiebe(bezug[0], bezug[1]);
    }
    return bezug;
  }

  // Zeichnet MapLibre ein Bild, zeichnen die Fahrzeuge im selben Bild mit derselben Matrix mit: so sitzen sie beim Ziehen
  // und Zoomen fest auf der Straße. Steht die Karte, zeichnet nur diese Fläche neu, mit der letzten Matrix.
  let matrix: Matrix | null = null, zuletztGezeichnet = 0;
  function zeichneFahrzeuge() {
    if (!matrix) return;
    passeFlaeche();
    zeichner.zeichne(matrix, rechneLage());
    zuletztGezeichnet = performance.now();
    rueckeSchild();
    rueckeHaltname();
  }
  const ebene = matrixEbene((m) => { matrix = Float64Array.from(m); zeichneFahrzeuge(); });
  let zuletztVersion = -1;

  let geladen = false;
  karte.on("load", () => {
    geladen = true;
    // Die Fahrzeuge über allem, auch über den Namen: Kein Name verdeckt einen Punkt
    karte.addLayer(ebene);
    ladeZeichen(karte, farben).catch((e) => console.error(e));
    if (linie) zeigeLinie(linie);
    if (halt) zeigeHalt(halt, haltText);
    zeigeIch();
    ladeEbenen();
    ebenenUhr = setInterval(() => { if (sichtbar) ladeEbenen(); }, EBENEN_TAKT_MS);
    // Kam die Fahrt aus der Adresse, bevor die Karte ihre Quellen hatte, wird sie jetzt gezeichnet
    if (gezeigteFahrt) zeigeFahrt(gezeigteFahrt);
    lade();
    starte();
    pruefUhr = setInterval(() => { if (sichtbar && lader.istFaellig()) lade(); }, 1000);
  });

  // ---------- Kartengrund ----------
  // Lädt er nicht (Datei fehlt, Netz weg), bleibt die Fläche ruhig, die Fahrzeuge fahren weiter und die Seite sagt es.
  // Fehlt die Datei, meldet MapLibre einen Fehler der Quelle; einzelne Kacheln zählen erst ab dem dritten Fehler in
  // Folge, denn beim schnellen Verschieben bricht MapLibre Kacheln ab.
  let grundFehler = 0, grundGemeldet: "da" | "fehlt" | null = kacheln ? null : "fehlt";
  if (!kacheln) queueMicrotask(() => melde("grund", "fehlt"));
  karte.on("error", (e: ErrorEvent & { sourceId?: string; tile?: unknown }) => {
    // Ein eigener Empfänger nimmt MapLibre das Melden ab: Fehler außerhalb des Kartengrunds gehen weiter in die Konsole
    if (e.sourceId !== QUELLE) return console.error(e.error ?? e);
    if ((e.error as Error | undefined)?.name === "AbortError") return;
    if ((!e.tile || ++grundFehler >= 3) && grundGemeldet !== "fehlt") { grundGemeldet = "fehlt"; melde("grund", "fehlt"); }
  });
  karte.on("sourcedata", (e) => {
    if (e.sourceId !== QUELLE || !e.tile || e.tile.state !== "loaded") return;
    grundFehler = 0;
    if (grundGemeldet !== "da") { grundGemeldet = "da"; melde("grund", "da"); }
  });

  // ---------- Laden ----------
  async function lade() {
    if (ohneFahrzeuge) return;
    if (linie && lader.istFaellig()) ladeLinienfahrzeuge();
    laufend?.abort();
    const ab = (laufend = new AbortController());
    const b = karte.getBounds();
    melde("zustand", { zustand: lader.zustand === "bereit" ? "bereit" : "laedt", satz: "" });
    try {
      const ergebnis = await lader.lade([b.getWest(), b.getSouth(), b.getEast(), b.getNorth()], karte.getZoom(), { signal: ab.signal });
      if (ab.signal.aborted) return;
      if (ergebnis) {
        zuletztGeladen = ergebnis;
        uebernimm();
      }
    } catch (e) {
      if ((e as Error | null)?.name !== "AbortError") console.error(e);
    }
    if (!ab.signal.aborted) melde("zustand", { zustand: lader.zustand, satz: lader.satz, stufe: lader.plan.stufe });
  }

  const quelle = (name: string) => karte.getSource<GeoJSONSource>(name);

  function uebernimm() {
    if (!zuletztGeladen) return;
    const gefiltert: Kachelantwort[] = zuletztGeladen.antworten.map(({ kachel, daten }) => ({
      kachel, daten: daten && { ...daten, fahrzeuge: (daten.fahrzeuge ?? []).filter((f) => gezeigteKlassen.includes(f.klasse)) },
    }));
    // Die Fahrzeuge der gewählten Linie zuerst: Sie zählen auch dort, wo die Kacheln sie nicht oder nur gezählt nennen
    if (linienfahrzeuge) gefiltert.unshift({ kachel: "linie", daten: linienfahrzeuge });
    flotte.uebernehme(gefiltert, Date.now(), linienfahrzeuge ? ["linie", ...zuletztGeladen.geladen] : zuletztGeladen.geladen);
    zeichneWege();
    quelle("zellen")?.setData(zellenGeoJSON(linie ? [] : flotte.zellen, gezeigteKlassen));
    zuletztVersion = -1;
    zeichneFahrzeuge();
    const imBild = flotte.liste.length;
    const gezaehlt = flotte.zellen.reduce((s, z) => s + gezeigteKlassen.reduce((t, k) => t + (z.klassen?.[k] ?? 0), 0), 0);
    melde("stand", { stand: flotte.stand, naechster: lader.faellig, fahrzeuge: imBild, gezaehlt, stufe: lader.plan.stufe });
    if (flotte.gewaehlt) melde("gewaehlt-neu", flotte.fahrzeuge.get(flotte.gewaehlt)?.daten ?? null);
  }

  // Die Wege sind nur Hintergrund: Nah dran zeigt der Grund sie besser, mit gewählter Linie stören sie, und bei sehr vielen
  // kostet ihr Übergeben an MapLibre mehr, als sie zeigen
  let wegeGezeigt = false;
  function zeichneWege() {
    const zeigen = karte.getZoom() < WEGE_BIS && !linie && flotte.wege.size <= WEGE_MAX;
    if (zeigen || wegeGezeigt) quelle("wege")?.setData(zeigen ? wegeGeoJSON(flotte.wege) : sammlung([]));
    wegeGezeigt = zeigen;
  }

  // ---------- Ebenen: Halte, Ausfälle, Aufzüge, Warnungen, Baustellen, Leihfahrzeuge ----------
  let gezeigteEbenen = ebenen;
  const konfig = ebenenkonfig ?? {};
  // Was zuletzt in einer Quelle steht: Nur eine andere Antwort geht wieder an MapLibre
  const zuletztIn = new Map<string, string>();
  const setze = (name: string, schluessel: string, daten: () => GeoJSON.FeatureCollection) => {
    if (zuletztIn.get(name) === schluessel) return;
    zuletztIn.set(name, schluessel);
    quelle(name)?.setData(daten());
  };
  const einmal = <T>(holen: () => Promise<T>) => new Kachelspeicher(holen, EBENEN_TAKT_MS - 5000);
  const speicher = {
    halte: new Kachelspeicher((k) => frage(`/karte/halte/${k as KachelText}`), HALTE_HALTBAR_MS),
    ausfaelle: new Kachelspeicher((k) => frage(`/karte/ausfaelle/${k as KachelText}`), EBENEN_TAKT_MS - 5000),
    baustellen: new Kachelspeicher((k) => frage(`/karte/baustellen/${k as KachelText}`), 5 * EBENEN_TAKT_MS),
    leihen: new Kachelspeicher((k) => frage(`/karte/leihen/${k as KachelText}`), 2 * EBENEN_TAKT_MS),
    aufzuege: einmal(() => frage("/karte/aufzuege")),
    warnungen: new Kachelspeicher(() => frage("/karte/warnungen"), 5 * EBENEN_TAKT_MS),
  };
  let aufzuege: Aufzug[] = [], baustellen: Kachelbaustelle[] = [], leihen: Leihfahrzeug[] = [], ebenenLauf = 0;
  const imBild = (z: number) => { const b = karte.getBounds(); return kachelnFuer([b.getWest(), b.getSouth(), b.getEast(), b.getNorth()], z, 0); };

  async function ladeEbenen() {
    const meiner = ++ebenenLauf, zoom = karte.getZoom(), stand: Ebenenstand = { fehlt: [], zuWeit: [] };
    // Eine Ebene: ist sie aus, wird ihre Quelle leer; ist die Karte zu weit weg, auch
    const lade = async <T>(e: Ebene, stufe: { ab_zoom?: number; kachel_zoom: number } | null | undefined, sp: Kachelspeicher<T>, zeige: (d: T[], schluessel: string) => void) => {
      // Mit gewählter Linie zählen nur ihre Halte
      if (!gezeigteEbenen.includes(e) || !stufe || (linie && (e === "halte" || e === "ausfaelle"))) return setze(e === "halte" ? "halte-netz" : e, "", () => sammlung([]));
      if (zoom < (stufe.ab_zoom ?? 0)) { stand.zuWeit.push(e); return setze(e === "halte" ? "halte-netz" : e, "", () => sammlung([])); }
      const kacheln = stufe.kachel_zoom ? imBild(stufe.kachel_zoom) : [""];
      try {
        const d = await sp.lade(kacheln);
        if (meiner === ebenenLauf) zeige(d, sp.stand + kacheln.join());
      } catch (x) { console.error(x); }
      if (sp.fehlt) stand.fehlt.push(e);
    };
    await Promise.all([
      lade("halte", haltstufe(konfig.halte, zoom) ?? (konfig.halte && { ...konfig.halte[0] }), speicher.halte, (d, s) => setze("halte-netz", s, () => haltePunkte(d.flatMap((x) => x.halte)))),
      lade("ausfaelle", konfig.ausfaelle, speicher.ausfaelle, (d, s) => setze("ausfaelle", s, () => ausfallPunkte(d.flatMap((x) => x.halte)))),
      lade("baustellen", konfig.baustellen, speicher.baustellen, (d, s) => setze("baustellen", s, () => { baustellen = d.flatMap((x) => x.baustellen); return punkte(baustellen, (b, i) => ({ i, art: b.art, gesperrt: Boolean(b.gesperrt) })); })),
      lade("leihen", konfig.leihen, speicher.leihen, (d, s) => setze("leihen", s, () => { leihen = d.flatMap((x) => x.fahrzeuge); return punkte(leihen, (l, i) => ({ i, art: l.art, n: l.n })); })),
      lade("aufzuege", konfig.aufzuege ? { kachel_zoom: 0 } : null, speicher.aufzuege, (d, s) => setze("aufzuege", s, () => { aufzuege = d[0].anlagen; return punkte(aufzuege, (_, i) => ({ i })); })),
      lade("warnungen", konfig.warnungen === false ? null : { kachel_zoom: 0 }, speicher.warnungen, (d, s) => setze("warnungen", s, () => ({
        // Entwarnungen gehören nicht auf die Karte, und die schwersten liegen oben
        type: "FeatureCollection", features: d[0].warnungen.features.filter((f) => f.properties.art !== "Cancel").sort((a, b) => schwereRang(a.properties) - schwereRang(b.properties)),
      }))),
    ]);
    if (meiner === ebenenLauf) melde("ebenen", stand);
  }

  // ---------- Eine Linie, ein Halt, der eigene Standort ----------
  let linie: Kartenlinie | null = null, linienfahrzeuge: Fahrzeugkachel | null = null, linienLauf = 0, halt: Punkt | null = null, haltText = "", ich: Punkt | null = null;

  /** Zeigt eine Linie: ihren Weg, ihre Halte und was auf ihr fährt; alles andere tritt zurück. null: wieder alles. */
  function zeigeLinie(neu: Kartenlinie | null) {
    const andere = neu?.linie_seite !== linie?.linie_seite || neu?.mitte.join() !== linie?.mitte.join();
    linie = neu;
    const weg: GeoJSON.Feature[] = [];
    for (const w of neu?.wege ?? []) {
      const p = dekodiere(w.punkte);
      if (p) weg.push({ type: "Feature", properties: { teil: "vor", art: w.art }, geometry: { type: "LineString", coordinates: linieAus(p) } });
    }
    quelle("fahrt")?.setData(sammlung(weg));
    quelle("halte")?.setData(punkte(neu?.halte ?? [], (h) => ({ name: h.name, vorbei: false, klein: true })));
    if (andere) { linienfahrzeuge = null; linienLauf++; flotte.zeigeNur(neu ? new Set() : null); zeichneWege(); if (geladen) ladeEbenen(); }
    if (neu && andere) ladeLinienfahrzeuge();
    else if (!neu) uebernimm();
  }

  async function ladeLinienfahrzeuge() {
    if (!linie || ohneFahrzeuge) return;
    const meiner = ++linienLauf;
    try {
      const d = await frage(`/karte/linie/fahrzeuge?${new URLSearchParams({ name: linie.linie_seite, bei: linie.mitte.join(), zoom: String(Math.round(karte.getZoom())) })}`);
      if (meiner !== linienLauf) return;
      linienfahrzeuge = d;
      flotte.zeigeNur(new Set(d.fahrzeuge.map((f) => f.id)));
      uebernimm();
      melde("linienfahrzeuge", d.fahrzeuge);
    } catch (e) {
      console.error(e);
      if (meiner === linienLauf && !linienfahrzeuge) melde("linienfahrzeuge", null);
    }
  }

  function zeigeHalt(wo: Punkt | null, name = "") {
    halt = wo;
    haltText = name;
    // Den Namen trägt jetzt das Schild; darunter stünde er halb verdeckt noch einmal
    if (geladen) karte.setFilter("halte-namen", name ? ["!=", ["get", "name"], name] : null);
    rueckeHaltname();
    quelle("halt-gewaehlt")?.setData(sammlung(wo ? [{ type: "Feature", properties: {}, geometry: { type: "Point", coordinates: wo } }] : []));
  }
  function zeigeIch(wo = ich) {
    ich = wo;
    quelle("ich")?.setData(sammlung(wo ? [{ type: "Feature", properties: {}, geometry: { type: "Point", coordinates: wo } }] : []));
  }

  // ---------- Bewegen ----------
  function bild() {
    schleife = 0;
    if (!sichtbar) return;
    // Hat die Karte in diesem Bild selbst gezeichnet, sind die Fahrzeuge schon dabei
    if (performance.now() - zuletztGezeichnet > 6) zeichneFahrzeuge();
    schleife = requestAnimationFrame(bild);
  }
  function starte() {
    stoppe();
    if (!sichtbar) return;
    if (wenigerBewegung) {
      zeichneFahrzeuge();
      stufenUhr = setInterval(zeichneFahrzeuge, STUFENTAKT_MS);
    } else schleife = requestAnimationFrame(bild);
  }
  function stoppe() {
    cancelAnimationFrame(schleife); schleife = 0;
    clearInterval(stufenUhr); stufenUhr = undefined;
  }
  const sichtwechsel = () => {
    sichtbar = !document.hidden;
    if (sichtbar) { starte(); if (lader.istFaellig()) lade(); }
    else stoppe();
  };
  document.addEventListener("visibilitychange", sichtwechsel);

  // ---------- Bewegen der Karte ----------
  karte.on("moveend", (e: { originalEvent?: unknown; verschoben?: boolean }) => {
    if (e.originalEvent || e.verschoben) verschoben = true;
    const c = karte.getCenter();
    melde("bewegt", { lon: c.lng, lat: c.lat, zoom: karte.getZoom(), verschoben });
    lade();
    if (geladen) { ladeEbenen(); if (wegeGezeigt !== (karte.getZoom() < WEGE_BIS && !linie)) zeichneWege(); }
  });
  karte.on("dragstart", () => (verschoben = true));
  karte.on("zoomstart", (e) => { if (e.originalEvent) verschoben = true; });

  // ---------- Zeigen und Wählen ----------
  // Das nächste Fahrzeug und alle, die mit ihm auf einem Punkt liegen; leer, wenn keins nah genug ist
  function unter(punkt: PointLike) {
    const pixel = 1 / (512 * 2 ** karte.getZoom()), p = karte.unproject(punkt);
    const f = flotte.naechstes(mercatorX(p.lng), mercatorY(p.lat), (TREFFER_PX + 4 * schildstufe()) * pixel);
    return f?.x == null ? [] : flotte.nahe(f.x, f.y, VERDECKT_PX * pixel);
  }
  /** Was außer Fahrzeugen an der Stelle steht: Zeichen und Halte im Umkreis eines Fingers, sonst die Warnungen darunter. */
  function stelleBei(punkt: { x: number; y: number }, umkreis: number): Stelle | null {
    if (!geladen) return null;
    const da = TREFFBAR.filter((id) => karte.getLayer(id));
    const nah = karte.queryRenderedFeatures([[punkt.x - umkreis, punkt.y - umkreis], [punkt.x + umkreis, punkt.y + umkreis]], { layers: da })
      .map((f) => { const [lon, lat] = (f.geometry as GeoJSON.Point).coordinates, q = karte.project([lon, lat]); return { f, lon, lat, d: Math.hypot(q.x - punkt.x, q.y - punkt.y) }; })
      .sort((a, b) => a.d - b.d)[0];
    if (nah) {
      const { f, lon, lat } = nah, i = Number(f.properties.i);
      if (f.layer.id.startsWith("baustellen")) return { art: "baustelle", baustelle: baustellen[i], lon, lat };
      if (f.layer.id === "leihen") return { art: "leihen", fahrzeug: leihen[i], lon, lat };
      // Aufzüge eines Bahnhofs liegen dicht beieinander: alle zusammen zeigen
      if (f.layer.id === "aufzuege") return { art: "aufzuege", anlagen: aufzuege.filter((a) => a.bahnhof === aufzuege[i].bahnhof), lon, lat };
      if (f.properties.name) return { art: "halt", name: String(f.properties.name), ausfall: f.layer.id === "ausfaelle" ? String(f.properties.text) : "", lon, lat };
    }
    const flaechen = karte.queryRenderedFeatures([punkt.x, punkt.y], { layers: ["warnungen"] });
    if (!flaechen.length) return null;
    const { lng, lat } = karte.unproject([punkt.x, punkt.y]);
    const warnungen = [...new Map(flaechen.map((f) => [f.properties.id, f.properties as Warnung])).values()];
    return { art: "warnungen", warnungen, lon: lng, lat };
  }

  karte.on("click", (e) => {
    const treffer = unter(e.point);
    if (!treffer.length) {
      const stelle = stelleBei(e.point, TREFFER_PX);
      if (stelle) { waehle(null); return melde("stelle", stelle); }
    }
    if (treffer.length > 1) { waehle(null); melde("mehrere", treffer.map((f) => f.daten)); return; }
    waehle(treffer[0]?.id ?? null);
    melde("gewaehlt", treffer[0]?.daten ?? null);
  });
  let zeigeBild = 0;
  karte.on("mousemove", (e) => {
    cancelAnimationFrame(zeigeBild);
    zeigeBild = requestAnimationFrame(() => {
      if (karte.isMoving()) return;
      const treffer = unter(e.point), f = treffer[0], stelle = f ? null : stelleBei(e.point, 8);
      karte.getCanvas().style.cursor = f || stelle ? "pointer" : "";
      const text = stelle?.art === "halt" ? stelle.name : "", id = f?.id ?? null;
      if (id === anker.id && text === anker.text) return;
      Object.assign(anker, { id, text, ort: text ? [stelle!.lon, stelle!.lat] : null });
      melde("zeige", f ? { daten: f.daten, weitere: treffer.length - 1 } : text ? { text, ausfall: stelle?.art === "halt" ? stelle.ausfall : "" } : null);
    });
  });
  karte.on("mouseout", () => { Object.assign(anker, { id: null, text: "", ort: null }); melde("zeige", null); });

  // ---------- Schilder an Fahrzeugen ----------
  // Ein Schild (das Element über der Karte) steht an seinem Fahrzeug: In jedem gezeichneten Bild, gleich nach den
  // Fahrzeugen, rückt es an die Stelle, an der das Fahrzeug in eben diesem Bild steht. So geht
  // es beim Ziehen, Zoomen und Fahren mit, ohne ein Bild hinterher zu sein.
  const anker: { id: string | null; text: string; ort: Punkt | null; element: HTMLElement | null } = { id: null, text: "", ort: null, element: null };
  function rueckeSchild() {
    const el = anker.element;
    if (!el) return;
    const lage = anker.id ? lageVon(anker.id) : anker.ort;
    if (!lage) { el.style.visibility = "hidden"; return; }
    const p = karte.project(lage);
    el.style.visibility = "";
    el.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)`;
  }

  // Der Name des gewählten Halts steht über den Fahrzeugen, die dort halten: als Element über der Karte, nicht als Schrift in ihr
  let haltname: HTMLElement | null = null;
  function rueckeHaltname() {
    if (!haltname) return;
    haltname.style.visibility = halt ? "" : "hidden";
    if (!halt) return;
    const p = karte.project(halt);
    haltname.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) translate(-50%, -100%)`;
  }

  function lageVon(id: string): Punkt | null {
    const f = flotte.fahrzeuge.get(id);
    return f?.x != null ? [laengeAus(f.x), breiteAus(f.y)] : f ? [f.lon, f.lat] : null;
  }

  function waehle(id: string | null) {
    flotte.waehle(id);
    zeichneFahrzeuge();
  }

  /** Zeichnet die Fahrt des gewählten Fahrzeugs (Antwort von /karte/fahrzeug) oder nichts. jetzt: Sekunden. */
  let gezeigteFahrt: Fahrzeugdetail | null = null;
  function zeigeFahrt(detail: Fahrzeugdetail | null, jetzt = Date.now() / 1000) {
    gezeigteFahrt = detail;
    if (linie) return; // Weg und Halte gehören gerade der Linie
    const fahrt: GeoJSON.FeatureCollection = { type: "FeatureCollection", features: [] }, halte: GeoJSON.FeatureCollection = { type: "FeatureCollection", features: [] };
    if (detail) {
      // Der Abschnitt, auf dem es gerade ist: der erste Halt, dessen Ankunft noch kommt
      const hs = detail.halte ?? [];
      let jetztBei = hs.findIndex((h) => (h.an ?? h.an_soll ?? -Infinity) > jetzt);
      if (jetztBei < 0) jetztBei = hs.length;
      (detail.wege ?? []).forEach((w, i) => {
        const punkte = dekodiere(w.punkte);
        if (punkte) fahrt.features.push({ type: "Feature", properties: { teil: i + 1 < jetztBei || detail.ausgefallen ? "hinter" : "vor", art: w.art ?? "gleis" }, geometry: { type: "LineString", coordinates: linieAus(punkte) } });
      });
      hs.forEach((h, i) => {
        // Ausgelassene Halte mit Kreuz, wie in der Tafel daneben; fällt die ganze Fahrt aus, sagt das schon die Tafel
        halte.features.push({ type: "Feature", properties: { vorbei: i < jetztBei || detail.ausgefallen, name: h.name, aus: h.status === "entfällt" && !detail.ausgefallen }, geometry: { type: "Point", coordinates: [h.lon, h.lat] } });
      });
    }
    quelle("fahrt")?.setData(fahrt);
    quelle("halte")?.setData(halte);
  }

  // ---------- Hell und dunkel ----------
  function neuFaerben() {
    farben = farbenDerSeite();
    zeichnerFarben = farbenFuerZeichner();
    if (geladen) { faerbe(karte, farben); ladeZeichen(karte, farben).catch((e) => console.error(e)); }
    zeichneFahrzeuge();
  }
  const waechter = new MutationObserver(neuFaerben);
  waechter.observe(document.documentElement, { attributes: true, attributeFilter: ["data-modus"] });
  const dunkel = matchMedia("(prefers-color-scheme: dark)");
  dunkel.addEventListener("change", neuFaerben);

  return {
    karte,
    flotte,
    lader,
    lade,
    waehle,
    zeigeFahrt,
    zeigeLinie,
    /** Hebt einen Halt hervor (Länge, Breite) oder keinen. */
    zeigeHalt,
    /** Der eigene Standort als Punkt. */
    zeigeIch,
    /** Welche Ebenen außer den Fahrzeugen zu sehen sind. */
    ebenen(liste: Ebene[]) { gezeigteEbenen = liste; if (geladen) ladeEbenen(); },
    ladeEbenen,
    /** Welche Klassen gezeigt werden (Wahl über der Karte). */
    klassen(liste: Fahrzeugklasse[]) { gezeigteKlassen = liste; uebernimm(); },
    weniger(ja: boolean) { wenigerBewegung = ja; starte(); },
    /** Lage eines Fahrzeugs in Länge und Breite, wie gerade gezeichnet. */
    lageVon,
    /** Das Element, das am Fahrzeug unter dem Zeiger steht (oder null). */
    schild(element: HTMLElement | null) { anker.element = element; rueckeSchild(); },
    /** Das Element mit dem Namen des gewählten Halts (oder null). */
    haltname(element: HTMLElement | null) { haltname = element; rueckeHaltname(); },
    /** Das Fahrzeug, an dem das Schild steht. */
    get schildAn() { return anker.id; },
    fliege(ziel: { center: Punkt; zoom: number }) { verschoben = true; karte.flyTo({ ...ziel, essential: true, ...(wenigerBewegung ? { animate: false } : {}) }); },
    passe(rahmen: Eckpunkte, optionen: FitBoundsOptions = {}) { verschoben = true; karte.fitBounds(rahmen, { padding: 48, maxZoom: 14, ...(wenigerBewegung ? { animate: false } : {}), ...optionen }); },
    zoome(um: number) { karte.easeTo({ zoom: karte.getZoom() + um, ...(wenigerBewegung ? { animate: false } : {}) }); },
    /** Setzt den Rand, den die Tafel zudeckt. Das Bild bleibt stehen: Nur die Mitte, auf die sich die Karte bezieht, zieht um. */
    rand(neu: Required<PaddingOptions>) {
      const alt = karte.getPadding();
      // Nur wenn er sich ändert: jumpTo hält auch mit denselben Werten einen laufenden Flug der Karte an
      if (alt.top === neu.top && alt.left === neu.left && alt.right === neu.right && alt.bottom === neu.bottom) return;
      const { clientWidth, clientHeight } = karte.getContainer();
      const center = karte.unproject([(clientWidth + neu.left - neu.right) / 2, (clientHeight + neu.top - neu.bottom) / 2]);
      karte.jumpTo({ center, padding: neu });
    },
    /** Rückt die Karte gerade so weit, dass ein Ort nicht unter der Tafel liegt; liegt er frei, bleibt sie stehen. */
    holeHervor(ort: Punkt) {
      const p = karte.project(ort), { right, bottom } = karte.getPadding(), { clientWidth, clientHeight } = karte.getContainer();
      const x = right ? Math.max(0, p.x - (clientWidth - right - LUFT)) : 0, y = bottom ? Math.max(0, p.y - (clientHeight - bottom - LUFT)) : 0;
      if (x || y) karte.panBy([x, y], { duration: 300, ...(wenigerBewegung ? { animate: false } : {}) });
    },
    weg() {
      stoppe();
      clearInterval(pruefUhr);
      clearInterval(ebenenUhr);
      ebenenLauf++; linienLauf++;
      laufend?.abort();
      waechter.disconnect();
      dunkel.removeEventListener("change", neuFaerben);
      document.removeEventListener("visibilitychange", sichtwechsel);
      zeichner.weg();
      karte.remove();
    },
  };
}
