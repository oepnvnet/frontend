// Was die Adresse der Karte trägt: /karte?mitte=50.9375,6.9603&zoom=12.5&verkehr=bus&fahrzeug=20261217-ab12cd
// mitte: Breite,Länge in Grad, wie man Koordinaten schreibt; zoom: Zoomstufe mit einer Stelle; verkehr: welche Fahrzeuge
// (ohne: alle); fahrzeug, halt oder linie: was gewählt ist (halt=Köln Neumarkt, linie=RE5 · National Express; bei=Breite,Länge,
// wenn es die Linie an mehreren Orten gibt); ebenen: was die Karte sonst zeigt (ebenen.ts). Ohne mitte und zoom zeigt die Karte ganz Deutschland.

import type { Fahrzeugklasse } from "@oepnvnet/style";
import { ebenenAus, type Ebene } from "./ebenen.ts";
import { einer, type Frage } from "../../lib/weg.svelte.ts";

export type Verkehr = "alle" | "zug" | "sbahn" | "stadtbahn" | "bus";
/** Ein Punkt als [Länge, Breite] in Grad. */
export type Punkt = [lon: number, lat: number];

/** Die Wahl über der Karte: wert ist der Wert von verkehr= in der Adresse, klassen die Klassen des Servers. */
export const VERKEHR: { wert: Verkehr; name: string; klassen: Fahrzeugklasse[] }[] = [
  { wert: "alle", name: "Alle", klassen: ["zug", "sbahn", "stadtbahn", "bus", "faehre", "sonst"] },
  { wert: "zug", name: "Züge", klassen: ["zug"] },
  { wert: "sbahn", name: "S-Bahn", klassen: ["sbahn"] },
  { wert: "stadtbahn", name: "Tram & U", klassen: ["stadtbahn"] },
  { wert: "bus", name: "Bus", klassen: ["bus", "sonst"] },
];

const zahl = (t: string | undefined) => (t != null && t !== "" && Number.isFinite(+t) ? +t : null);

/** Was die Karte zeigt; null: steht nicht in der Adresse. */
export interface Kartenansicht { mitte: Punkt | null; zoom: number | null; verkehr: Verkehr; fahrzeug: string | null; halt: string | null; linie: string | null; bei: string | null; ebenen: Ebene[] }

const text = (t: string | undefined) => (t && t.length <= 300 ? t : null);

/** Liest die Frage der Adresse; mitte als [lon, lat]. */
export function ansichtAus(frage: Frage = {}): Kartenansicht {
  const [lat, lon] = String(einer(frage.mitte) ?? "").split(",").map(zahl);
  const gueltig = lat != null && lon != null && Math.abs(lat) <= 85 && Math.abs(lon) <= 180;
  const zoom = zahl(einer(frage.zoom));
  const verkehr = VERKEHR.some((v) => v.wert === einer(frage.verkehr)) ? einer(frage.verkehr) as Verkehr : "alle";
  const fahrzeug = einer(frage.fahrzeug);
  return {
    mitte: gueltig ? [lon, lat] : null,
    zoom: zoom != null && zoom >= 0 && zoom <= 22 ? zoom : null,
    verkehr,
    fahrzeug: typeof fahrzeug === "string" && /^[\w.:-]{1,80}$/.test(fahrzeug) ? fahrzeug : null,
    halt: text(einer(frage.halt)), linie: text(einer(frage.linie)), bei: text(einer(frage.bei)),
    ebenen: ebenenAus(einer(frage.ebenen)),
  };
}

/**
 * Die Werte für die Adresse. Nah herangezoomt mit mehr Stellen, damit der geteilte Ausschnitt derselbe ist; die
 * Ansicht über ganz Deutschland (verschoben = false) steht nicht in der Adresse.
 */
export function frageAus({ lon, lat, zoom, verkehr = "alle", fahrzeug = null, verschoben = true }: { lon: number; lat: number; zoom: number; verkehr?: Verkehr; fahrzeug?: string | null; verschoben?: boolean }) {
  const stellen = zoom >= 12 ? 5 : zoom >= 8 ? 4 : 3;
  const runde = (x: number) => String(+x.toFixed(stellen));
  return {
    mitte: verschoben ? `${runde(lat)},${runde(lon)}` : "",
    zoom: verschoben ? String(+zoom.toFixed(1)) : "",
    verkehr: verkehr === "alle" ? "" : verkehr,
    fahrzeug: fahrzeug ?? "",
  };
}
