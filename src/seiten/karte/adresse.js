// Was die Adresse der Karte trägt: /karte?mitte=50.9375,6.9603&zoom=12.5&verkehr=bus&fahrzeug=20261217-ab12cd
// mitte: Breite,Länge in Grad, wie man Koordinaten schreibt; zoom: Zoomstufe mit einer Stelle; verkehr: welche Fahrzeuge
// (ohne: alle); fahrzeug: das gewählte. Ohne mitte und zoom zeigt die Karte ganz Deutschland.

/** Die Wahl über der Karte: wert ist der Wert von verkehr= in der Adresse, klassen die Klassen des Servers. */
export const VERKEHR = [
  { wert: "alle", name: "Alle", klassen: ["zug", "sbahn", "stadtbahn", "bus", "faehre", "sonst"] },
  { wert: "zug", name: "Züge", klassen: ["zug"] },
  { wert: "sbahn", name: "S-Bahn", klassen: ["sbahn"] },
  { wert: "stadtbahn", name: "Tram und U-Bahn", klassen: ["stadtbahn"] },
  { wert: "bus", name: "Bus", klassen: ["bus", "sonst"] },
];

const zahl = (t) => (t != null && t !== "" && Number.isFinite(+t) ? +t : null);

/** Liest die Frage der Adresse: { mitte: [lon, lat] | null, zoom | null, verkehr, fahrzeug | null }. */
export function ansichtAus(frage = {}) {
  const einer = (w) => (Array.isArray(w) ? w[0] : w);
  const [lat, lon] = String(einer(frage.mitte) ?? "").split(",").map(zahl);
  const gueltig = lat != null && lon != null && Math.abs(lat) <= 85 && Math.abs(lon) <= 180;
  const zoom = zahl(einer(frage.zoom));
  const verkehr = VERKEHR.some((v) => v.wert === einer(frage.verkehr)) ? einer(frage.verkehr) : "alle";
  const fahrzeug = einer(frage.fahrzeug);
  return {
    mitte: gueltig ? [lon, lat] : null,
    zoom: zoom != null && zoom >= 0 && zoom <= 22 ? zoom : null,
    verkehr,
    fahrzeug: typeof fahrzeug === "string" && /^[\w.:-]{1,80}$/.test(fahrzeug) ? fahrzeug : null,
  };
}

/**
 * Die Werte für die Adresse. Nah herangezoomt mit mehr Stellen, damit der geteilte Ausschnitt derselbe ist; die
 * Ansicht über ganz Deutschland (verschoben = false) steht nicht in der Adresse.
 */
export function frageAus({ lon, lat, zoom, verkehr = "alle", fahrzeug = null, verschoben = true }) {
  const stellen = zoom >= 12 ? 5 : zoom >= 8 ? 4 : 3;
  const runde = (x) => String(+x.toFixed(stellen));
  return {
    mitte: verschoben ? `${runde(lat)},${runde(lon)}` : "",
    zoom: verschoben ? String(+zoom.toFixed(1)) : "",
    verkehr: verkehr === "alle" ? "" : verkehr,
    fahrzeug: fahrzeug ?? "",
  };
}
