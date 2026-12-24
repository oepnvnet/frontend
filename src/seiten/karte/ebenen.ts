// Was die Karte außer den Fahrzeugen zeigen kann, und woher es kommt. Welche Ebenen an sind, sagt die Adresse
// (ebenen=halte,warnungen); ohne Angabe gelten die, die Reisende brauchen. Welche es gibt, sagt der Server in
// /karte/konfig unter `ebenen`; was er nicht kennt, bietet die Karte nicht an.

import type { SymbolName } from "@oepnvnet/style";
import type { Ebenenkonfig, Haltstufe } from "../../lib/antworten.ts";

export type Ebene = "halte" | "ausfaelle" | "aufzuege" | "warnungen" | "baustellen" | "leihen";

export interface Ebenenwahl { wert: Ebene; name: string; symbol: SymbolName; standard: boolean }

/** In der Reihenfolge, in der die Karte sie anbietet. standard: ohne Angabe in der Adresse an. */
export const EBENEN: Ebenenwahl[] = [
  { wert: "halte", name: "Haltestellen", symbol: "strecke", standard: true },
  { wert: "ausfaelle", name: "Ausfälle", symbol: "ausfall", standard: true },
  { wert: "aufzuege", name: "Aufzüge, die nicht gehen", symbol: "aufzug", standard: false },
  { wert: "warnungen", name: "Wetter und Gefahren", symbol: "warnung", standard: false },
  { wert: "baustellen", name: "Baustellen auf Autobahnen", symbol: "baustelle", standard: false },
  { wert: "leihen", name: "Leihräder und Roller", symbol: "rad", standard: false },
];

const STANDARD = EBENEN.filter((e) => e.standard).map((e) => e.wert);

/** Liest ebenen= aus der Adresse; „keine“ schaltet alles aus, Unbekanntes fällt weg. */
export function ebenenAus(text: string | undefined): Ebene[] {
  if (!text) return STANDARD;
  const teile = text.split(",");
  return EBENEN.map((e) => e.wert).filter((e) => teile.includes(e));
}

/** Der Wert für die Adresse: leer, wenn es die Vorgabe ist. */
export function ebenenText(an: Ebene[]) {
  const liste = EBENEN.map((e) => e.wert).filter((e) => an.includes(e));
  if (liste.join() === STANDARD.join()) return "";
  return liste.join(",") || "keine";
}

/** Welche Ebenen dieser Server liefert. Ältere nennen `ebenen` nicht: Dann bleibt, was sie schon konnten. */
export function angebot(konfig: Ebenenkonfig | null | undefined): Ebene[] {
  if (!konfig) return ["warnungen"];
  return EBENEN.map((e) => e.wert).filter((e) => (e === "halte" ? konfig.halte?.length : konfig[e]));
}

/** Die letzte Stufe der Halte, deren ab_zoom die Karte erreicht; null: so weit draußen gibt es keine Halte. */
export function haltstufe(stufen: Haltstufe[] | undefined, zoom: number): Haltstufe | null {
  return stufen?.findLast((s) => zoom >= s.ab_zoom) ?? null;
}

interface Eintrag<T> { daten: T; bis: number }

/**
 * Hält Kacheln einer Ebene, bis sie zu alt sind. lade(kacheln) gibt, was da ist, und wirft nur, wenn keine Kachel kam: Fehlt eine,
 * zeigt die Karte die übrigen, sagt es (fehlt) und fragt beim nächsten Mal wieder. Fällt eine frische Antwort aus, gilt die alte weiter.
 */
export class Kachelspeicher<T> {
  #speicher = new Map<string, Eintrag<T>>();
  fehlt = false;
  /** Steigt mit jeder neuen Antwort: So sieht die Karte, ob sie etwas neu zeichnen muss. */
  stand = 0;
  hole: (kachel: string) => Promise<T>;
  haltbar: number;
  jetzt: () => number;
  constructor(hole: (kachel: string) => Promise<T>, haltbar: number, jetzt = () => Date.now()) {
    this.hole = hole; this.haltbar = haltbar; this.jetzt = jetzt;
  }

  async lade(kacheln: string[]): Promise<T[]> {
    const t = this.jetzt();
    const zuHolen = kacheln.filter((k) => !((this.#speicher.get(k)?.bis ?? 0) > t));
    const ergebnisse = await Promise.allSettled(zuHolen.map((k) => this.hole(k)));
    ergebnisse.forEach((e, i) => { if (e.status === "fulfilled") { this.#speicher.set(zuHolen[i], { daten: e.value, bis: t + this.haltbar }); this.stand++; } });
    const schlecht = ergebnisse.find((e) => e.status === "rejected");
    this.fehlt = Boolean(schlecht);
    // Nicht unbegrenzt sammeln: die ältesten Kacheln zuerst weg
    for (const k of this.#speicher.keys()) { if (this.#speicher.size <= 80) break; if (!kacheln.includes(k)) this.#speicher.delete(k); }
    const da = kacheln.flatMap((k) => { const e = this.#speicher.get(k); return e ? [e.daten] : []; });
    if (schlecht && !da.length) throw schlecht.reason;
    return da;
  }
}
