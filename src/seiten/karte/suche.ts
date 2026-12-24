// Die Suche über der Karte: Orte aus dem Grund der Karte, Halte und Linien vom Server (GET /karte/suche), alles in ganz
// Deutschland. Ältere Server suchen nicht; dann kommen Halte und Linien aus dem, was gerade geladen ist. Ein Treffer trägt,
// wohin die Karte springt: "ort\nLänge,Breite,Zoom", "halt\nLänge,Breite,Zoom", "linie\nBreite,Länge", "fahrzeug\n<id>".

import { linieGenannt } from "../../lib/zuege.ts";
import { betreiberName, name } from "./worte.ts";
import type { Kartenfahrzeug, Kartenhalt, Kartensuche } from "../../lib/antworten.ts";

const klein = (t: string | null | undefined) => String(t ?? "").toLocaleLowerCase("de-DE").normalize("NFC").replace(/ß/g, "ss");
const ohnePunkte = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
/** Wie jemand einen Namen ohne Umlaute tippt: „köln“ als „koln“ und als „koeln“. */
const schreibweisen = (t: string | null | undefined) => {
  const k = klein(t), schlicht = ohnePunkte(k), lang = ohnePunkte(k.replace(/[äöü]/g, (u) => ({ ä: "ae", ö: "oe", ü: "ue" })[u]!));
  return schlicht === lang ? [schlicht] : [schlicht, lang];
};

/** Zoom für einen Ort nach seiner Größe: Großstädte weiter weg, Dörfer näher. */
export const ortZoom = (einwohner: number) => (einwohner >= 1000000 ? 10.5 : einwohner >= 200000 ? 11.5 : einwohner >= 50000 ? 12.5 : 13.5);

/** Ein Ort aus orte.json. */
export type Suchort = [name: string, lon: number, lat: number, einwohner: number];
interface Suchbestand { orte?: Suchort[]; halte?: Map<string, Kartenhalt>; fahrzeuge?: Map<string, { daten?: Kartenfahrzeug; geht?: number | null }> }
/** Ein Treffer; wert sagt, wohin die Karte springt. */
export interface Treffer { wert: string; name: string; zusatz?: string; linieSeite?: string }

/**
 * Die Gruppen für die Suche (wie Suche aus @oepnvnet/style sie nimmt). orte: [[Name, lon, lat, Einwohner], …] nach
 * Größe; halte: Map id → { name, lon, lat }; fahrzeuge: Map id → { daten }. Ein Wort am Anfang zählt mehr als mitten
 * im Namen.
 */
export function suchgruppen(text: string, { orte = [], halte = new Map(), fahrzeuge = new Map() }: Suchbestand = {}, je = 4) {
  const gesucht = schreibweisen(text.trim()), q = gesucht[0];
  if (q.length < 2) return [];
  const beginnt = (w: string) => gesucht.some((g) => w.startsWith(g));
  const passt = (n: string) => Math.max(...schreibweisen(n).map((k) => (beginnt(k) ? 2 : k.split(/[\s,.()/-]+/).some(beginnt) ? 1 : 0)));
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

/** Halte und Linien aus der Antwort des Servers, hinter den Orten. mitte: Linien, die dort fahren, wo die Karte steht, zuerst: „RE5“ gibt es oft. */
export function mitServer(orte: ReturnType<typeof suchgruppen>, d: Kartensuche, mitte?: { lng: number; lat: number }, je = 4): ReturnType<typeof suchgruppen> {
  const hier = (l: Kartensuche["linien"][number]) => Number(Boolean(mitte && l.rahmen && l.rahmen[0] <= mitte.lng && l.rahmen[1] <= mitte.lat && l.rahmen[2] >= mitte.lng && l.rahmen[3] >= mitte.lat));
  const halte = d.halte.slice(0, je).map((h): Treffer => ({ wert: `halt\n${h.lon},${h.lat},15.5`, name: h.name, zusatz: h.ort && !h.name.includes(h.ort) ? h.ort : undefined }));
  const linien = [...d.linien].sort((a, b) => hier(b) - hier(a)).slice(0, je).map((l): Treffer => ({
    wert: `linie\n${l.lat},${l.lon}\n${l.linie_seite}`, linieSeite: l.linie_seite,
    name: l.klasse === "zug" ? linieGenannt(l.linie) : name({ linie: l.linie, klasse: l.klasse, art: l.art }), zusatz: betreiberName(l.betreiber) ?? undefined,
  }));
  return [...orte.filter((g) => g.name === "Orte"), ...(halte.length ? [{ name: "Halte", eintraege: halte }] : []), ...(linien.length ? [{ name: "Linien", eintraege: linien }] : [])];
}
