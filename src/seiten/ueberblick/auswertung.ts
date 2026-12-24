// Formt die Antworten des Servers für den Überblick: den Pivot je Stunde (CSV, /erkunden/pivot) und die Orte
// (/erkunden/orte). Alle Anteile beziehen sich auf die Halte mit Echtzeit, wie die Pünktlichkeit des Servers.

import { csv } from "../../lib/daten.ts";
import { pfad, type Frage } from "../../lib/weg.svelte.ts";
import type { Stufe } from "@oepnvnet/style";
import type { Ort } from "../../lib/antworten.ts";

/** Bis zu so vielen Minuten Verspätung zählt ein Halt als pünktlich. */
export const TOLERANZ = 5;
/** Grenze zwischen „6 bis 15 Minuten“ und „mehr als 15“. */
export const SPAET = 15;
/** So viele Orte zeigen Karte und Rangliste, die mit den meisten Halten zuerst. */
export const ORTE_ANZAHL = 80;
/** Orte mit weniger Halten mit Echtzeit fallen heraus; ihr Anteil schwankt zu sehr. */
export const ORTE_MINDESTENS = 1000;

const zahlOder0 = (x: string | undefined) => (Number.isFinite(Number(x)) && x !== "" ? Number(x) : 0);

/** Eine Stunde aus dem Pivot; mit: Halte mit Echtzeit, mittel: Verspätung in Minuten. */
interface Pivotstunde { tag: string; stunde: number; halte: number; mit: number; puenktlich: number; gefahren: number; ausgefallen: number; mittel: number | null }

/** Ein Tag in Deutschland, oder leer ohne Halte mit Echtzeit. */
export type Tagesauswertung = { leer: true; halte: number } | {
  leer: false; halte: number; mit: number; anteil: number; mittel: number | null; teile: Teil[]; verlauf: Stundenwert[];
};
export interface Teil { name: string; anteil: number; stufe?: Stufe }
/** Eine Stunde des Tagesverlaufs; last: Anteil an der vollsten Stunde. tag nur, wenn die Reihe über Mitternacht läuft. */
export interface Stundenwert { tag?: string; stunde: number; anteil: number; halte: number; last: number }

/**
 * Die Zeilen des Pivots je Stunde als Zahlen, nach der Zeit sortiert. Spaltennamen wie der Server sie schreibt.
 * Mit der Spalte „Tag“ (Pivot nach Tag und Stunde, für die letzten 24 Stunden) trägt jede Zeile ihren Tag.
 */
export function stundenAusPivot(text: string | null | undefined): Pivotstunde[] {
  if (typeof text !== "string" || !text.trim()) return [];
  return csv(text)
    .map((z) => ({
      tag: z["Tag"] ?? "",
      stunde: parseInt(z["Stunde"], 10),
      halte: zahlOder0(z["Halte"]),
      mit: zahlOder0(z["Halte mit Echtzeit"]),
      puenktlich: zahlOder0(z["pünktlich"]),
      gefahren: zahlOder0(z["gefahren"]),
      ausgefallen: zahlOder0(z["ausgefallen"]),
      mittel: z["Verspätung min"] === "" || z["Verspätung min"] == null ? null : Number(z["Verspätung min"]),
    }))
    .filter((z) => Number.isInteger(z.stunde) && z.stunde >= 0 && z.stunde < 24)
    .sort((a, b) => a.tag.localeCompare(b.tag) || a.stunde - b.stunde);
}

const summe = (liste: Pivotstunde[], feld: "halte" | "mit" | "puenktlich" | "gefahren" | "ausgefallen") => liste.reduce((s, z) => s + z[feld], 0);

/**
 * Der ganze Tag aus dem Pivot mit 5 Minuten Toleranz; `textSpaet` ist derselbe Pivot mit 15 Minuten und darf fehlen.
 * `fortlaufend`: die Stunden sind die letzten 24 Stunden, nach der Zeit geordnet, nicht 0 bis 23 Uhr.
 * Ergebnis: { leer: true } ohne Halte mit Echtzeit, sonst { halte, mit, anteil, mittel, teile, verlauf }.
 */
export function tagAuswerten(text: string | null | undefined, textSpaet: string | null = null, { fortlaufend = false } = {}): Tagesauswertung {
  const stunden = stundenAusPivot(text);
  const halte = summe(stunden, "halte");
  const mit = summe(stunden, "mit");
  if (!mit) return { leer: true, halte };

  const puenktlich = summe(stunden, "puenktlich");
  const gefahren = summe(stunden, "gefahren");
  const ausgefallen = summe(stunden, "ausgefallen");

  // Mittlere Verspätung: die Mittel der Stunden, gewogen mit ihren gefahrenen Halten
  const mitMittel = stunden.filter((z) => z.mittel != null && Number.isFinite(z.mittel) && z.gefahren > 0);
  const gewicht = summe(mitMittel, "gefahren");
  const mittel = gewicht ? mitMittel.reduce((s, z) => s + z.mittel! * z.gefahren, 0) / gewicht : null;

  // Der zweite Pivot gilt nur, wenn er dieselben Halte zählt. Am laufenden Tag kann er einen anderen Stand haben.
  let bis15: number | null = null;
  if (textSpaet != null) {
    const spaet = stundenAusPivot(textSpaet);
    const p15 = summe(spaet, "puenktlich");
    if (summe(spaet, "mit") === mit && p15 >= puenktlich && p15 <= gefahren) bis15 = p15;
  }

  return {
    leer: false,
    halte,
    mit,
    anteil: (100 * puenktlich) / mit,
    mittel,
    teile: teile({ mit, puenktlich, gefahren, ausgefallen, bis15 }),
    verlauf: fortlaufend ? verlaufFortlaufend(stunden) : verlauf(stunden),
  };
}

/**
 * Woraus sich die Halte mit Echtzeit zusammensetzen, für das Band. Ohne `bis15` lassen sich die Verspätungen
 * nicht teilen; dann steht ein Teil für alle über 5 Minuten. Leere Teile fallen heraus.
 */
export function teile({ mit, puenktlich, gefahren, ausgefallen, bis15 = null }: { mit: number; puenktlich: number; gefahren: number; ausgefallen: number; bis15?: number | null }) {
  const anteil = (n: number) => (100 * n) / mit;
  const liste: Teil[] = [{ name: "pünktlich", anteil: anteil(puenktlich), stufe: "gut" }];
  if (bis15 != null) {
    liste.push({ name: "6 bis 15 Minuten zu spät", anteil: anteil(bis15 - puenktlich), stufe: "zaeh" });
    liste.push({ name: "mehr als 15 Minuten zu spät", anteil: anteil(gefahren - bis15), stufe: "schlecht" });
  } else {
    liste.push({ name: "mehr als 5 Minuten zu spät", anteil: anteil(gefahren - puenktlich), stufe: "zaeh" });
  }
  liste.push({ name: "ausgefallen", anteil: anteil(ausgefallen) });
  return liste.filter((t) => t.anteil > 0);
}

/**
 * Die Stunden für den Tagesverlauf: { stunde, anteil, last, halte }, last ist der Anteil an der vollsten Stunde.
 * Die Reihe läuft ab 0 Uhr bis zur ersten Stunde ohne Halte mit Echtzeit; am laufenden Tag endet sie so bei der
 * letzten ausgewerteten Stunde.
 */
export function verlauf(stunden: Pivotstunde[]): Stundenwert[] {
  const werte: Omit<Stundenwert, "last">[] = [];
  for (let h = 0; h < 24; h++) {
    const z = stunden.find((s) => s.stunde === h);
    if (!z || !z.mit) break;
    werte.push({ stunde: h, anteil: (100 * z.puenktlich) / z.mit, halte: z.halte });
  }
  const voll = Math.max(1, ...werte.map((w) => w.halte));
  return werte.map((w) => ({ ...w, last: w.halte / voll }));
}

/**
 * Die letzten 24 Stunden für den Tagesverlauf, in der Reihenfolge der Zeit: { tag, stunde, anteil, last, halte }.
 * Stunden ohne Halte mit Echtzeit stehen mit dem Anteil 0 und der Höhe 0 darin, damit jede Säule ihre Stunde behält.
 */
export function verlaufFortlaufend(stunden: Pivotstunde[]): Stundenwert[] {
  const werte = stunden.slice(-24).map((z) => ({ tag: z.tag, stunde: z.stunde, anteil: z.mit ? (100 * z.puenktlich) / z.mit : 0, halte: z.mit ? z.halte : 0 }));
  const voll = Math.max(1, ...werte.map((w) => w.halte));
  return werte.map((w) => ({ ...w, last: w.halte / voll }));
}

// Rahmen um Deutschland: Orte außerhalb (z. B. Ausland oder falsche Koordinaten) lägen neben der Karte
const IN_DEUTSCHLAND = (o: Ort) => o.lon >= 5.8 && o.lon <= 15.1 && o.lat >= 47.2 && o.lat <= 55.1;

// Verwaltungszusätze wie „(Kreisfreie Stadt Essen)“ oder „(Kreisfreie Stadt)“ gehören nicht in Karte und Rangliste
const VERWALTUNG = /\s*\(Kreisfreie Stadt[^)]*\)|,\s*Kreisfreie Stadt\b/gi;
export const ortKurzName = (name: string | null | undefined) => String(name ?? "").replace(VERWALTUNG, "").trim();

/**
 * Ob ein Ort ein kaputter Datenstrom statt echten Verkehrs ist (wie Ulm bei fehlerhaften DELFI-Meldungen):
 * mindestens 10 Orte im Vergleich, die Mitte liegt bei mindestens 80 %, und der Ort fällt um mehr als 25 Punkte
 * (oder um mehr als 20 Punkte und mindestens 10 Punkte unter den zweitschlechtesten) ab.
 */
export function ortGlaubhaft(ort: { anteil: number } | null | undefined, alle: { anteil: number }[]) {
  if (!ort || !Number.isFinite(ort.anteil)) return false;
  if (ort.anteil < 20) return false;
  if (alle.length < 10) return true;
  const sortiert = alle.map((o) => o.anteil).filter(Number.isFinite).sort((a, b) => a - b);
  if (sortiert.length < 10) return true;
  const mitte = sortiert.length % 2 ? sortiert[(sortiert.length - 1) / 2] : (sortiert[sortiert.length / 2 - 1] + sortiert[sortiert.length / 2]) / 2;
  if (mitte < 80) return true;
  if (ort.anteil < mitte - 25) return false;
  const zweit = sortiert[1];
  if (ort.anteil === sortiert[0] && ort.anteil < mitte - 20 && ort.anteil < zweit - 10) return false;
  return true;
}

/** Ein Ort auf Karte und Rangliste. roh: der Name beim Server, wenn er anders heißt. */
export interface Vergleichsort { name: string; roh?: string; bahnhof: string; lon: number; lat: number; anteil: number; gewicht: number }

/**
 * Die Orte für Karte und Rangliste: die mit den meisten Halten zuerst, höchstens `anzahl`.
 * Die zehn größten tragen auf der Karte ihren Namen (gewicht 3). Orte außerhalb Deutschlands, „unbekannt“ und
 * offensichtlich fehlerhafte Datenströme fallen heraus.
 * `bahnhof` ist der Halt mit den meisten Halten im Ort; `roh` bewahrt den Servernamen für die Adresse.
 */
export function orteAuswerten(antwort: { orte: Ort[] } | null | undefined, anzahl = ORTE_ANZAHL): Vergleichsort[] {
  const gueltig = (antwort?.orte ?? [])
    .filter((o) => o.puenktlichkeit != null && Number.isFinite(o.lat) && Number.isFinite(o.lon) && IN_DEUTSCHLAND(o)
      && o.mit_echtzeit >= ORTE_MINDESTENS && o.bahnhof && !/^unbekannt$/i.test(String(o.name ?? "").trim()))
    .sort((a, b) => b.halte - a.halte)
    .slice(0, anzahl)
    .map((o) => ({
      name: ortKurzName(o.name),
      ...(ortKurzName(o.name) !== o.name ? { roh: o.name } : {}),
      bahnhof: o.bahnhof,
      lon: o.lon,
      lat: o.lat,
      anteil: o.puenktlichkeit!,
    }));
  return gueltig
    .filter((o) => ortGlaubhaft(o, gueltig))
    .map((o, i) => ({ ...o, gewicht: i < 10 ? 3 : i < 25 ? 2 : 1 }));
}

/** Wohin die Wahl eines Orts auf Karte und Rangliste führt: zur Stadt selbst, nicht zu ihrem größten Bahnhof. */
export const ortAdresse = (ort: { name: string; roh?: string }, tag?: Frage[string]) => pfad("ort", ort.roh ?? ort.name, { tag });
