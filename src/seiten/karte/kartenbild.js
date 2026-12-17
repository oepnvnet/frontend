// Die Karte selbst: MapLibre mit dem eigenen Grund, die Fahrzeuge als WebGL-Ebene, das Laden der Kacheln und die
// Schleife, die in jedem Bild die Lage rechnet. Wird erst auf der Seite /karte geladen (MapLibre ist groß).

import { Map as Karte, setWorkerUrl } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import arbeiter from "maplibre-gl/dist/maplibre-gl-worker.mjs?url";
import { Flotte } from "./flotte.js";
import { Lader } from "./lader.js";
import { STUFEN, breiteAus, dekodiere, laengeAus, mercatorX, mercatorY } from "./kacheln.js";
import { fahrzeugEbene, rgb } from "./zeichner.js";
import { faerbe, farbenDerSeite, linieAus, ortsnamen, stil, wegeGeoJSON, zellenGeoJSON } from "./grundkarte.js";

setWorkerUrl(arbeiter);

/** Deutschland mit etwas Rand, für die erste Ansicht */
export const DEUTSCHLAND = [[5.6, 47.2], [15.3, 55.1]];
// Weiter weg oder näher heran hat die Karte nichts zu zeigen
const GRENZEN = [[-2, 43], [24, 58.5]];
/** Bei weniger Bewegung rückt die Karte die Fahrzeuge so oft weiter, in Millisekunden */
export const STUFENTAKT_MS = 5000;
/** Höchstens so viele Wege zeichnet die Karte als Linien hinter den Fahrzeugen */
export const WEGE_MAX = 6000;
/** So weit (Bildpunkte) um ein Fahrzeug trifft ein Klick oder Tippen */
const TREFFER_PX = 14;

/**
 * Baut die Karte in behaelter. grund: grund.json. ansicht: { mitte, zoom } aus der Adresse oder null.
 * melde(ereignis, wert): "zustand" (Lader), "bewegt" ({ lon, lat, zoom, verschoben }), "gewaehlt" (Fahrzeug oder
 * null), "zeige" (Fahrzeug unter dem Zeiger oder null, mit Bildpunkt), "namen" (Ortsnamen), "stand" (Zahlen).
 */
export function baueKarte(behaelter, { grund, ansicht, stufen, hole, klassen, weniger, melde }) {
  // Ohne Stufen (der Server liefert noch keine Fahrzeuge) zeigt die Karte nur ihren Grund und fragt nichts
  const ohneFahrzeuge = !stufen?.length;
  let farben = farbenDerSeite();
  const flotte = new Flotte();
  const lader = new Lader({ hole, stufen: ohneFahrzeuge ? STUFEN : stufen });
  let gezeigteKlassen = klassen;
  let wenigerBewegung = weniger;
  let laufend = null, zuletztGeladen = null, schleife = 0, stufenUhr = 0, pruefUhr = 0, sichtbar = !document.hidden;
  let bezug = [0.5, 0.5];
  let zuletztGerechnet = 0;
  let verschoben = Boolean(ansicht?.mitte);

  const karte = new Karte({
    container: behaelter,
    style: stil(grund, farben),
    ...(ansicht?.mitte ? { center: ansicht.mitte, zoom: ansicht.zoom ?? 10 } : { bounds: DEUTSCHLAND, fitBoundsOptions: { padding: 16 } }),
    maxBounds: GRENZEN,
    minZoom: 4,
    maxZoom: 17,
    dragRotate: false,
    pitchWithRotate: false,
    touchPitch: false,
    renderWorldCopies: false,
    attributionControl: false,
    fadeDuration: 0,
    locale: { "ScrollZoomBlocker.CtrlMessage": "Zum Zoomen Strg gedrückt halten und scrollen" },
  });
  karte.getCanvas().setAttribute("aria-label", "Karte mit jedem Bus und jeder Bahn, die gerade fährt");
  karte.touchZoomRotate.disableRotation();
  karte.keyboard.disableRotation();

  const farbenFuerZeichner = () => ({ stufen: [farben.gut, farben.zaeh, farben.schlecht, farben.tinte3].map(rgb), grund: rgb(farben.grund), tinte: rgb(farben.tinte) });
  let zeichnerFarben = farbenFuerZeichner();
  const ebene = fahrzeugEbene(flotte, {
    farben: () => zeichnerFarben,
    // Kleiner weit draußen, größer nah dran
    groesse: () => Math.min(1.7, Math.max(0.6, 0.75 + (karte.getZoom() - 5) * 0.12)),
    vorBild: () => {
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
    },
  });
  let zuletztVersion = -1;

  karte.on("load", () => {
    karte.addLayer(ebene);
    lade();
    starte();
    pruefUhr = setInterval(() => { if (sichtbar && lader.istFaellig()) lade(); }, 1000);
    namen();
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
      if (e?.name !== "AbortError") console.error(e);
    }
    if (!ab.signal.aborted) melde("zustand", { zustand: lader.zustand, satz: lader.satz, stufe: lader.plan.stufe });
  }

  function uebernimm() {
    if (!zuletztGeladen) return;
    const gefiltert = zuletztGeladen.antworten.map(({ kachel, daten }) => ({
      kachel, daten: daten && { ...daten, fahrzeuge: (daten.fahrzeuge ?? []).filter((f) => gezeigteKlassen.includes(f.klasse)) },
    }));
    flotte.uebernehme(gefiltert, Date.now(), zuletztGeladen.geladen);
    // Die Wege sind nur Hintergrund; bei sehr vielen kostet ihr Übergeben an MapLibre mehr, als sie zeigen
    karte.getSource("wege")?.setData(flotte.wege.size <= WEGE_MAX ? wegeGeoJSON(flotte.wege) : { type: "FeatureCollection", features: [] });
    karte.getSource("zellen")?.setData(zellenGeoJSON(flotte.zellen, gezeigteKlassen));
    zuletztVersion = -1;
    karte.triggerRepaint();
    const imBild = flotte.liste.length;
    const gezaehlt = flotte.zellen.reduce((s, z) => s + gezeigteKlassen.reduce((t, k) => t + (z.klassen?.[k] ?? 0), 0), 0);
    melde("stand", { stand: flotte.stand, naechster: lader.faellig, fahrzeuge: imBild, gezaehlt, stufe: lader.plan.stufe });
    if (flotte.gewaehlt) melde("gewaehlt-neu", flotte.fahrzeuge.get(flotte.gewaehlt)?.daten ?? null);
  }

  // ---------- Bewegen ----------
  function bild() {
    schleife = 0;
    if (!sichtbar) return;
    karte.triggerRepaint();
    schleife = requestAnimationFrame(bild);
  }
  function starte() {
    stoppe();
    if (!sichtbar) return;
    if (wenigerBewegung) {
      karte.triggerRepaint();
      stufenUhr = setInterval(() => karte.triggerRepaint(), STUFENTAKT_MS);
    } else schleife = requestAnimationFrame(bild);
  }
  function stoppe() {
    cancelAnimationFrame(schleife); schleife = 0;
    clearInterval(stufenUhr); stufenUhr = 0;
  }
  const sichtwechsel = () => {
    sichtbar = !document.hidden;
    if (sichtbar) { starte(); if (lader.istFaellig()) lade(); }
    else stoppe();
  };
  document.addEventListener("visibilitychange", sichtwechsel);

  // ---------- Bewegen der Karte ----------
  let namenBild = 0;
  function namen() {
    cancelAnimationFrame(namenBild);
    namenBild = requestAnimationFrame(() => {
      const { width, height } = behaelter.getBoundingClientRect();
      melde("namen", ortsnamen(grund.orte, karte.getZoom(), width, height, (lon, lat) => { const p = karte.project([lon, lat]); return [p.x, p.y]; }));
    });
  }
  karte.on("move", namen);
  karte.on("moveend", (e) => {
    if (e.originalEvent || e.verschoben) verschoben = true;
    const c = karte.getCenter();
    melde("bewegt", { lon: c.lng, lat: c.lat, zoom: karte.getZoom(), verschoben });
    lade();
  });
  karte.on("dragstart", () => (verschoben = true));
  karte.on("zoomstart", (e) => { if (e.originalEvent) verschoben = true; });

  // ---------- Zeigen und Wählen ----------
  function unter(punkt) {
    const z = karte.getZoom();
    const p = karte.unproject(punkt);
    const grenze = TREFFER_PX / (512 * 2 ** z);
    return flotte.naechstes(mercatorX(p.lng), mercatorY(p.lat), grenze);
  }
  karte.on("click", (e) => {
    const f = unter(e.point);
    waehle(f?.id ?? null);
    melde("gewaehlt", f?.daten ?? null);
  });
  let zeigeBild = 0;
  karte.on("mousemove", (e) => {
    cancelAnimationFrame(zeigeBild);
    zeigeBild = requestAnimationFrame(() => {
      const f = unter(e.point);
      karte.getCanvas().style.cursor = f ? "pointer" : "";
      melde("zeige", f ? { daten: f.daten, x: e.point.x, y: e.point.y } : null);
    });
  });
  karte.on("mouseout", () => melde("zeige", null));

  function waehle(id) {
    flotte.waehle(id);
    karte.triggerRepaint();
  }

  /** Zeichnet die Fahrt des gewählten Fahrzeugs (Antwort von /karte/fahrzeug) oder nichts. jetzt: Sekunden. */
  function zeigeFahrt(detail, jetzt = Date.now() / 1000) {
    const fahrt = { type: "FeatureCollection", features: [] }, halte = { type: "FeatureCollection", features: [] };
    if (detail) {
      // Der Abschnitt, auf dem es gerade ist: der erste Halt, dessen Ankunft noch kommt
      const hs = detail.halte ?? [];
      let jetztBei = hs.findIndex((h) => (h.an ?? h.an_soll ?? -Infinity) > jetzt);
      if (jetztBei < 0) jetztBei = hs.length;
      (detail.wege ?? []).forEach((w, i) => {
        const punkte = dekodiere(w.punkte);
        if (punkte) fahrt.features.push({ type: "Feature", properties: { teil: i + 1 < jetztBei ? "hinter" : "vor" }, geometry: { type: "LineString", coordinates: linieAus(punkte) } });
      });
      hs.forEach((h, i) => {
        if (h.status === "entfällt") return;
        halte.features.push({ type: "Feature", properties: { vorbei: i < jetztBei, name: h.name }, geometry: { type: "Point", coordinates: [h.lon, h.lat] } });
      });
    }
    karte.getSource("fahrt")?.setData(fahrt);
    karte.getSource("halte")?.setData(halte);
  }

  // ---------- Hell und dunkel ----------
  function neuFaerben() {
    farben = farbenDerSeite();
    zeichnerFarben = farbenFuerZeichner();
    if (karte.isStyleLoaded()) faerbe(karte, farben);
    karte.triggerRepaint();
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
    klassen(liste) { gezeigteKlassen = liste; uebernimm(); },
    weniger(ja) { wenigerBewegung = ja; starte(); },
    /** Lage eines Fahrzeugs in Länge und Breite, wie gerade gezeichnet. */
    lageVon(id) {
      const f = flotte.fahrzeuge.get(id);
      return f?.x != null ? [laengeAus(f.x), breiteAus(f.y)] : f ? [f.lon, f.lat] : null;
    },
    fliege(ziel) { verschoben = true; karte.flyTo({ ...ziel, essential: true, ...(wenigerBewegung ? { animate: false } : {}) }); },
    passe(rahmen, optionen = {}) { verschoben = true; karte.fitBounds(rahmen, { padding: 48, maxZoom: 14, ...(wenigerBewegung ? { animate: false } : {}), ...optionen }); },
    zoome(um) { karte.easeTo({ zoom: karte.getZoom() + um, ...(wenigerBewegung ? { animate: false } : {}) }); },
    weg() {
      stoppe();
      clearInterval(pruefUhr);
      laufend?.abort();
      waechter.disconnect();
      dunkel.removeEventListener("change", neuFaerben);
      document.removeEventListener("visibilitychange", sichtwechsel);
      karte.remove();
    },
  };
}
