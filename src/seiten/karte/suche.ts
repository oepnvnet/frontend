// Die Suche über der Karte: Orte aus dem Grund der Karte (ganz Deutschland), Halte und Linien aus dem, was gerade
// geladen ist. Ein Treffer trägt, wohin die Karte springt: "ort\nLänge,Breite,Zoom", "halt\n…", "fahrzeug\n<id>".

import { name } from "./worte.ts";
import type { Kartenfahrzeug, Kartenhalt } from "../../lib/antworten.ts";

const klein = (t: string | null | undefined) => String(t ?? "").toLocaleLowerCase("de-DE").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/ß/g, "ss");

/** Zoom für einen Ort nach seiner Größe: Großstädte weiter weg, Dörfer näher. */
export const ortZoom = (einwohner: number) => (einwohner >= 1000000 ? 10.5 : einwohner >= 200000 ? 11.5 : einwohner >= 50000 ? 12.5 : 13.5);

/** Ein Ort aus orte.json. */
export type Suchort = [name: string, lon: number, lat: number, einwohner: number];
interface Suchbestand { orte?: Suchort[]; halte?: Map<string, Kartenhalt>; fahrzeuge?: Map<string, { daten?: Kartenfahrzeug; geht?: number | null }> }
/** Ein Treffer; wert sagt, wohin die Karte springt. */
export interface Treffer { wert: string; name: string; zusatz?: string }

/**
 * Die Gruppen für die Suche (wie Suche aus @oepnvnet/style sie nimmt). orte: [[Name, lon, lat, Einwohner], …] nach
 * Größe; halte: Map id → { name, lon, lat }; fahrzeuge: Map id → { daten }. Ein Wort am Anfang zählt mehr als mitten
 * im Namen.
 */
export function suchgruppen(text: string, { orte = [], halte = new Map(), fahrzeuge = new Map() }: Suchbestand = {}, je = 4) {
  const q = klein(text).trim();
  if (q.length < 2) return [];
  const passt = (n: string) => { const k = klein(n); return k.startsWith(q) ? 2 : k.split(/[\s,.()/-]+/).some((w) => w.startsWith(q)) ? 1 : 0; };
  const gruppen: { name: string; eintraege: Treffer[] }[] = [];

  const o: [passt: number, ...Suchort][] = [];
  for (const [n, lon, lat, ew] of orte) {
    const p = passt(n);
    if (p) o.push([p, n, lon, lat, ew]);
  }
  o.sort((a, b) => b[0] - a[0] || b[4] - a[4]);
  if (o.length) gruppen.push({ name: "Orte", eintraege: o.slice(0, je).map(([, n, lon, lat, ew]) => ({ wert: `ort\n${lon},${lat},${ortZoom(ew)}`, name: n })) });

  const h = new Map<string, [number, Kartenhalt]>();
  for (const x of halte.values()) {
    const p = passt(x.name);
    if (p && !h.has(x.name)) h.set(x.name, [p, x]);
  }
  const hl = [...h.values()].sort((a, b) => b[0] - a[0] || a[1].name.length - b[1].name.length);
  if (hl.length) gruppen.push({ name: "Halte", eintraege: hl.slice(0, je).map(([, x]) => ({ wert: `halt\n${x.lon},${x.lat},15`, name: x.name })) });

  const l = new Map<string, [number, string, Kartenfahrzeug]>();
  for (const f of fahrzeuge.values()) {
    const d = f.daten;
    if (!d || f.geht != null) continue;
    const n = name(d);
    const p = Math.max(passt(n), passt(d.linie));
    if (p && !l.has(n + "\n" + d.ziel)) l.set(n + "\n" + d.ziel, [p, n, d]);
  }
  const ll = [...l.values()].sort((a, b) => b[0] - a[0] || a[1].localeCompare(b[1], "de", { numeric: true }));
  if (ll.length) gruppen.push({ name: "Linien", eintraege: ll.slice(0, je).map(([, n, d]) => ({ wert: `fahrzeug\n${d.id}`, name: n, zusatz: `nach ${d.ziel}` })) });
  return gruppen;
}
