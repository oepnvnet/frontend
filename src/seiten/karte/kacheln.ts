// Welche Antworten die Karte vom Server holt: Stufe nach Zoom, die Kacheln über dem Ausschnitt, die Linien der Wege.
// Vertrag: state.md im Repo der Agenten, "Live vehicle map: server contract". GET /karte/konfig nennt unter
// fahrzeuge die Stufen; je Stufe gibt es Kacheln GET /karte/fahrzeuge/{z}/{x}/{y}.

import type { Kartenstufe } from "../../lib/antworten.ts";

/** Die Stufen, wenn /karte/konfig keine nennt: bis Zoom 8 nur Züge, bis 11 alle Bahnen, darüber auch Busse. */
export const STUFEN: Kartenstufe[] = [
  { kachel_zoom: 5, ab_zoom: 0, klassen: ["zug"] },
  { kachel_zoom: 8, ab_zoom: 8, klassen: ["zug", "sbahn", "stadtbahn", "faehre"] },
  { kachel_zoom: 10, ab_zoom: 11, klassen: ["zug", "sbahn", "stadtbahn", "faehre", "bus", "sonst"] },
];

/** Die letzte Stufe, deren ab_zoom der Zoom der Karte erreicht. */
export function stufeFuer(zoom: number, stufen = STUFEN) {
  let gewaehlt = stufen[0];
  for (const s of stufen) if (zoom >= s.ab_zoom && s.ab_zoom >= gewaehlt.ab_zoom) gewaehlt = s;
  return gewaehlt;
}

/** Länge und Breite in Web-Mercator zwischen 0 und 1, wie MapLibre rechnet. */
export const mercatorX = (lon: number) => (lon + 180) / 360;
export const mercatorY = (lat: number) => {
  const s = Math.sin((Math.max(-85.0511, Math.min(85.0511, lat)) * Math.PI) / 180);
  return 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI);
};
export const laengeAus = (x: number) => x * 360 - 180;
export const breiteAus = (y: number) => (Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) * 180) / Math.PI;

/** Ein Ausschnitt in Grad. */
export type Rahmen = [west: number, sued: number, ost: number, nord: number];

/**
 * Die Kacheln bei Zoom z, die den Ausschnitt [West, Süd, Ost, Nord] decken, mit einer Kachel Rand ringsum.
 * Ergebnis: Liste aus "z/x/y", von der Mitte nach außen geordnet (die Mitte lädt zuerst).
 */
export function kachelnFuer([west, sued, ost, nord]: Rahmen, z: number, rand = 1) {
  const n = 2 ** z;
  const kx = (lon: number) => Math.floor(mercatorX(lon) * n), ky = (lat: number) => Math.floor(mercatorY(lat) * n);
  const x0 = Math.max(0, kx(west) - rand), x1 = Math.min(n - 1, kx(ost) + rand);
  const y0 = Math.max(0, ky(nord) - rand), y1 = Math.min(n - 1, ky(sued) + rand);
  const mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
  const liste: [x: number, y: number, abstand: number][] = [];
  for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) liste.push([x, y, (x - mx) ** 2 + (y - my) ** 2]);
  return liste.sort((a, b) => a[2] - b[2]).map(([x, y]) => `${z}/${x}/${y}`);
}

/**
 * Liest eine Google-kodierte Linie (Genauigkeit 5, Breite vor Länge) in Mercator-Punkte [x0, y0, x1, y1, …].
 * Kaputte Linien geben null zurück: lieber kein Weg als einer quer übers Land.
 */
export function dekodiere(text: string | null | undefined) {
  if (typeof text !== "string" || !text) return null;
  const werte: number[] = [];
  let i = 0, lat = 0, lon = 0;
  const zahl = () => {
    let ergebnis = 0, verschiebung = 0, b: number;
    do {
      if (i >= text.length) return null;
      b = text.charCodeAt(i++) - 63;
      ergebnis |= (b & 0x1f) << verschiebung;
      verschiebung += 5;
    } while (b >= 0x20);
    return ergebnis & 1 ? ~(ergebnis >> 1) : ergebnis >> 1;
  };
  while (i < text.length) {
    const dlat = zahl(), dlon = zahl();
    if (dlat == null || dlon == null) return null;
    lat += dlat; lon += dlon;
    werte.push(mercatorX(lon / 1e5), mercatorY(lat / 1e5));
  }
  return werte.length >= 2 ? Float64Array.from(werte) : null;
}

/** Kodiert Länge/Breite-Paare als Google-Linie (für Beispieldaten und Tests). */
export function kodiere(punkte: Iterable<readonly [number, number]>) {
  let text = "", plat = 0, plon = 0;
  const zahl = (v: number) => {
    let w = v < 0 ? ~(v << 1) : v << 1;
    while (w >= 0x20) { text += String.fromCharCode((0x20 | (w & 0x1f)) + 63); w >>= 5; }
    text += String.fromCharCode(w + 63);
  };
  for (const [lon, lat] of punkte) {
    const la = Math.round(lat * 1e5), lo = Math.round(lon * 1e5);
    zahl(la - plat); zahl(lo - plon);
    plat = la; plon = lo;
  }
  return text;
}

/**
 * Ab diesem Zoom liefert /karte/fahrzeug den Verlauf einer Fahrt in der feinsten Stufe (Gleise auf 10 m, Straßen auf
 * 5 m genau); darunter gröber (Gleise bis 500 m, Straßen 30 m), passend zur Ansicht beim Holen.
 */
export const VERLAUF_FEIN_AB = 12;
/** Ist der Verlauf, geholt beim Zoom geholt, für die Ansicht beim Zoom jetzt zu grob? Dann neu holen. */
export const verlaufZuGrob = (geholt: number | null, jetzt: number) => geholt != null && geholt < VERLAUF_FEIN_AB && Math.round(jetzt) > geholt;
