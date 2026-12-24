// Die Karte selbst: MapLibre mit dem eigenen Kartengrund, die Fahrzeuge in einer eigenen Fläche darüber, das Laden der Kacheln und
// die Schleife, die in jedem Bild die Lage rechnet. Wird erst auf der Seite /karte geladen (MapLibre ist groß).

import { Map as Karte, addProtocol, setWorkerUrl, type ErrorEvent, type FitBoundsOptions, type GeoJSONSource, type PointLike } from "maplibre-gl";
import { Protocol } from "pmtiles";
import "maplibre-gl/dist/maplibre-gl.css";
import arbeiter from "maplibre-gl/dist/maplibre-gl-worker.mjs?url";
import { Flotte } from "./flotte.ts";
import { Lader, type HoleKachel, type Laderzustand } from "./lader.ts";
import { STUFEN, breiteAus, dekodiere, laengeAus, mercatorX, mercatorY } from "./kacheln.ts";
import { baueZeichner, matrixEbene, rgb, type Matrix, type Zeichnerfarben } from "./zeichner.ts";
import { faerbe, farbenDerSeite, linieAus, stil, wegeGeoJSON, zellenGeoJSON } from "./grundkarte.ts";
import { QUELLE } from "./grund/ebenen.ts";
import type { Fahrzeugklasse } from "@oepnvnet/style";
import type { Fahrzeugdetail, Kartenfahrzeug, Kartenstufe } from "../../lib/antworten.ts";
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
/** Punkte, die so nah beieinander liegen, verdecken sich: ein Klick kann nicht wissen, welcher gemeint ist */
const VERDECKT_PX = 6;

/** Zahlen zum laufenden Stand; gezaehlt: Fahrzeuge, die bei diesem Zoom nur als Fleck stehen. */
export interface Kartenstand { stand: number; naechster: number; fahrzeuge: number; gezaehlt: number; stufe: Kartenstufe | null }
/** Was die Karte meldet, je Ereignis mit seinem Wert. */
export type Melde = (...ereignis:
  | [art: "zustand", wert: { zustand: Laderzustand; satz: string; stufe?: Kartenstufe | null }]
  | [art: "bewegt", wert: { lon: number; lat: number; zoom: number; verschoben: boolean }]
  | [art: "gewaehlt" | "gewaehlt-neu", wert: Kartenfahrzeug | null]
  | [art: "mehrere", wert: Kartenfahrzeug[]]
  | [art: "zeige", wert: { daten: Kartenfahrzeug; weitere: number } | null]
  | [art: "stand", wert: Kartenstand]
  | [art: "grund", wert: "da" | "fehlt"]) => void;
interface Kartenoptionen {
  kacheln: string | null; ansicht: Pick<Kartenansicht, "mitte" | "zoom"> | null; stufen: Kartenstufe[] | null; hole: HoleKachel; klassen: Fahrzeugklasse[]; weniger: boolean; melde: Melde;
}
export type Kartenbild = ReturnType<typeof baueKarte>;

/**
 * Baut die Karte in behaelter. kacheln: Adresse des Kartengrunds (pmtiles://…) oder null. ansicht: { mitte, zoom }
 * aus der Adresse oder null. melde(ereignis, wert): "zustand" (Lader), "bewegt" ({ lon, lat, zoom, verschoben }),
 * "gewaehlt" (Fahrzeug oder null), "mehrere" (ein Klick traf mehrere übereinander), "zeige" (Fahrzeug unter dem Zeiger
 * und wie viele es verdeckt, oder null), "stand" (Zahlen), "grund"
 * ("da" oder "fehlt": ob der Kartengrund lädt).
 */
export function baueKarte(behaelter: HTMLElement, { kacheln, ansicht, stufen, hole, klassen, weniger, melde }: Kartenoptionen) {
  // Ohne Stufen (der Server liefert noch keine Fahrzeuge) zeigt die Karte nur ihren Grund und fragt nichts
  const ohneFahrzeuge = !stufen?.length;
  let farben = farbenDerSeite();
  const flotte = new Flotte();
  const lader = new Lader({ hole, stufen: ohneFahrzeuge ? STUFEN : stufen! });
  let gezeigteKlassen = klassen;
  let wenigerBewegung = weniger;
  let laufend: AbortController | null = null, zuletztGeladen: Awaited<ReturnType<Lader["lade"]>> = null, schleife = 0;
  let stufenUhr: Uhr, pruefUhr: Uhr, sichtbar = !document.hidden;
  let bezug: [number, number] = [0.5, 0.5];
  let zuletztGerechnet = 0;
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

  const farbenFuerZeichner = (): Zeichnerfarben => ({ stufen: [farben.gut, farben.zaeh, farben.schlecht, farben.tinte3].map(rgb), grund: rgb(farben.grund), tinte: rgb(farben.tinte) });
  let zeichnerFarben = farbenFuerZeichner();
  const flaeche = document.createElement("canvas");
  Object.assign(flaeche.style, { position: "absolute", inset: "0", width: "100%", height: "100%", pointerEvents: "none" });
  const zeichner = baueZeichner(flaeche, flotte, {
    farben: () => zeichnerFarben,
    // Kleiner weit draußen, größer nah dran
    groesse: () => Math.min(1.7, Math.max(0.6, 0.75 + (karte.getZoom() - 5) * 0.12)),
  });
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
  }
  const ebene = matrixEbene((m) => { matrix = Float64Array.from(m); zeichneFahrzeuge(); });
  let zuletztVersion = -1;

  karte.on("load", () => {
    // Die Fahrzeuge über allem, auch über den Namen: Kein Name verdeckt einen Punkt
    karte.addLayer(ebene);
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
    const gefiltert = zuletztGeladen.antworten.map(({ kachel, daten }) => ({
      kachel, daten: daten && { ...daten, fahrzeuge: (daten.fahrzeuge ?? []).filter((f) => gezeigteKlassen.includes(f.klasse)) },
    }));
    flotte.uebernehme(gefiltert, Date.now(), zuletztGeladen.geladen);
    // Die Wege sind nur Hintergrund; bei sehr vielen kostet ihr Übergeben an MapLibre mehr, als sie zeigen
    quelle("wege")?.setData(flotte.wege.size <= WEGE_MAX ? wegeGeoJSON(flotte.wege) : { type: "FeatureCollection", features: [] });
    quelle("zellen")?.setData(zellenGeoJSON(flotte.zellen, gezeigteKlassen));
    zuletztVersion = -1;
    zeichneFahrzeuge();
    const imBild = flotte.liste.length;
    const gezaehlt = flotte.zellen.reduce((s, z) => s + gezeigteKlassen.reduce((t, k) => t + (z.klassen?.[k] ?? 0), 0), 0);
    melde("stand", { stand: flotte.stand, naechster: lader.faellig, fahrzeuge: imBild, gezaehlt, stufe: lader.plan.stufe });
    if (flotte.gewaehlt) melde("gewaehlt-neu", flotte.fahrzeuge.get(flotte.gewaehlt)?.daten ?? null);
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
  });
  karte.on("dragstart", () => (verschoben = true));
  karte.on("zoomstart", (e) => { if (e.originalEvent) verschoben = true; });

  // ---------- Zeigen und Wählen ----------
  // Das nächste Fahrzeug und alle, die mit ihm auf einem Punkt liegen; leer, wenn keins nah genug ist
  function unter(punkt: PointLike) {
    const pixel = 1 / (512 * 2 ** karte.getZoom()), p = karte.unproject(punkt);
    const f = flotte.naechstes(mercatorX(p.lng), mercatorY(p.lat), TREFFER_PX * pixel);
    return f?.x == null ? [] : flotte.nahe(f.x, f.y, VERDECKT_PX * pixel);
  }
  karte.on("click", (e) => {
    const treffer = unter(e.point);
    if (treffer.length > 1) { waehle(null); melde("mehrere", treffer.map((f) => f.daten)); return; }
    waehle(treffer[0]?.id ?? null);
    melde("gewaehlt", treffer[0]?.daten ?? null);
  });
  let zeigeBild = 0;
  karte.on("mousemove", (e) => {
    cancelAnimationFrame(zeigeBild);
    zeigeBild = requestAnimationFrame(() => {
      const treffer = unter(e.point), f = treffer[0];
      karte.getCanvas().style.cursor = f ? "pointer" : "";
      if ((f?.id ?? null) === anker.id) return;
      anker.id = f?.id ?? null;
      melde("zeige", f ? { daten: f.daten, weitere: treffer.length - 1 } : null);
    });
  });
  karte.on("mouseout", () => { anker.id = null; melde("zeige", null); });

  // ---------- Schilder an Fahrzeugen ----------
  // Ein Schild (das Element über der Karte) steht an seinem Fahrzeug: In jedem gezeichneten Bild, gleich nach den
  // Fahrzeugen, rückt es an die Stelle, an der das Fahrzeug in eben diesem Bild steht. So geht
  // es beim Ziehen, Zoomen und Fahren mit, ohne ein Bild hinterher zu sein.
  const anker: { id: string | null; element: HTMLElement | null } = { id: null, element: null };
  function rueckeSchild() {
    const el = anker.element;
    if (!el) return;
    const lage = anker.id ? lageVon(anker.id) : null;
    if (!lage) { el.style.visibility = "hidden"; return; }
    const p = karte.project(lage);
    el.style.visibility = "";
    el.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)`;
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
    const fahrt: GeoJSON.FeatureCollection = { type: "FeatureCollection", features: [] }, halte: GeoJSON.FeatureCollection = { type: "FeatureCollection", features: [] };
    if (detail) {
      // Der Abschnitt, auf dem es gerade ist: der erste Halt, dessen Ankunft noch kommt
      const hs = detail.halte ?? [];
      let jetztBei = hs.findIndex((h) => (h.an ?? h.an_soll ?? -Infinity) > jetzt);
      if (jetztBei < 0) jetztBei = hs.length;
      (detail.wege ?? []).forEach((w, i) => {
        const punkte = dekodiere(w.punkte);
        if (punkte) fahrt.features.push({ type: "Feature", properties: { teil: i + 1 < jetztBei ? "hinter" : "vor", art: w.art ?? "gleis" }, geometry: { type: "LineString", coordinates: linieAus(punkte) } });
      });
      hs.forEach((h, i) => {
        if (h.status === "entfällt") return;
        halte.features.push({ type: "Feature", properties: { vorbei: i < jetztBei, name: h.name }, geometry: { type: "Point", coordinates: [h.lon, h.lat] } });
      });
    }
    quelle("fahrt")?.setData(fahrt);
    quelle("halte")?.setData(halte);
  }

  // ---------- Hell und dunkel ----------
  function neuFaerben() {
    farben = farbenDerSeite();
    zeichnerFarben = farbenFuerZeichner();
    if (karte.isStyleLoaded()) faerbe(karte, farben);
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
    /** Welche Klassen gezeigt werden (Wahl über der Karte). */
    klassen(liste: Fahrzeugklasse[]) { gezeigteKlassen = liste; uebernimm(); },
    weniger(ja: boolean) { wenigerBewegung = ja; starte(); },
    /** Lage eines Fahrzeugs in Länge und Breite, wie gerade gezeichnet. */
    lageVon,
    /** Das Element, das am Fahrzeug unter dem Zeiger steht (oder null). */
    schild(element: HTMLElement | null) { anker.element = element; rueckeSchild(); },
    /** Das Fahrzeug, an dem das Schild steht. */
    get schildAn() { return anker.id; },
    fliege(ziel: { center: Punkt; zoom: number }) { verschoben = true; karte.flyTo({ ...ziel, essential: true, ...(wenigerBewegung ? { animate: false } : {}) }); },
    passe(rahmen: Eckpunkte, optionen: FitBoundsOptions = {}) { verschoben = true; karte.fitBounds(rahmen, { padding: 48, maxZoom: 14, ...(wenigerBewegung ? { animate: false } : {}), ...optionen }); },
    zoome(um: number) { karte.easeTo({ zoom: karte.getZoom() + um, ...(wenigerBewegung ? { animate: false } : {}) }); },
    weg() {
      stoppe();
      clearInterval(pruefUhr);
      laufend?.abort();
      waechter.disconnect();
      dunkel.removeEventListener("change", neuFaerben);
      document.removeEventListener("visibilitychange", sichtwechsel);
      zeichner.weg();
      karte.remove();
    },
  };
}
