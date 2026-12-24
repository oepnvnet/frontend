// Tage und Zahlen so, wie die Seite sie zeigt. Tage gelten in deutscher Ortszeit, als JJJJ-MM-TT.

import type { Holen } from "./daten.ts";
import type { Frage } from "./weg.svelte.ts";

const BERLIN = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit" });

/** Der heutige Tag in Deutschland, `versatz` Tage davor oder danach: tag(-1) ist gestern. */
export function tag(versatz = 0, jetzt = new Date()) {
  const [j, m, t] = BERLIN.format(jetzt).split("-").map(Number);
  return new Date(Date.UTC(j, m - 1, t + versatz)).toISOString().slice(0, 10);
}

const istTag = (s: Frage[string]): s is string => /^\d{4}-\d{2}-\d{2}$/.test((s ?? "") as string) && !Number.isNaN(Date.parse(s as string));

/** Der erste Tag der Aufzeichnung: früher gibt es keine Daten. */
export const BEGINN = "2026-10-06";

/** Der erste Tag, zu dem der Server Daten hat; ohne Antwort BEGINN. lies: holeEinmal aus daten.ts. */
export const ersterTag = (lies: Holen) => lies("/erkunden/verzeichnis").then((v) => v?.datenstand?.von || BEGINN, () => BEGINN);

/** So viele Stunden umfasst „Heute“, wenn der Server sie kennt. */
export const FENSTER = 24;

/** Ob die Adresse einen Tag nennt, der noch kommt; die Seite zeigt dann „Heute“ und sagt es. */
export const tagKommt = (frage: Frage | null | undefined, jetzt = new Date()) => istTag(frage?.tag) && frage!.tag! > tag(0, jetzt);

/** Ob die Adresse einen Tag nennt. Ohne Tag gilt „Heute“, die Vorgabe jeder Seite. */
export const tagGewaehlt = (frage: Frage | null | undefined, jetzt = new Date()) => istTag(frage?.tag) && frage!.tag! <= tag(0, jetzt);

/**
 * Der gewählte Tag aus der Adresse; ohne Angabe, bei Unsinn oder einem Tag in der Zukunft heute.
 * Ob die Seite für „Heute“ die letzten 24 Stunden zeigt, sagt `fenster`.
 */
export function gewaehlterTag(frage: Frage | null | undefined, jetzt = new Date()): string {
  return tagGewaehlt(frage, jetzt) ? frage!.tag as string : tag(0, jetzt);
}

/**
 * Ob die Seite die letzten 24 Stunden zeigt: die Adresse nennt keinen Tag, und der Server kennt das Fenster
 * (`stunden_max` im Verzeichnis). Sonst gilt der Kalendertag. lies: holeEinmal aus daten.ts.
 */
export async function fenster(frage: Frage | null | undefined, lies: Holen) {
  if (tagGewaehlt(frage)) return false;
  const v = await lies("/erkunden/verzeichnis").catch(() => null);
  return (v?.stunden_max ?? 0) >= FENSTER;
}

/** Ein Zeitraum in einer Frage an den Server; stunden: die letzten Stunden statt ganzer Tage. */
export interface Zeitraum { von: string; bis: string; stunden?: number }

/** Der Zeitraum für eine Frage an den Server: ein Kalendertag oder, mit `mitFenster`, die letzten 24 Stunden. */
export function ausschnitt(t: string, mitFenster: boolean, jetzt = new Date()): Zeitraum {
  return mitFenster ? { von: tag(-1, jetzt), bis: tag(0, jetzt), stunden: FENSTER } : { von: t, bis: t };
}

/** „Gestern“, „Heute“ oder „Am 3. Dezember“: so beginnt ein Satz über den Tag. */
export function tagImSatz(t: string, jetzt = new Date()) {
  if (t === tag(0, jetzt)) return "Heute";
  if (t === tag(-1, jetzt)) return "Gestern";
  const d = new Date(t + "T12:00:00Z");
  const mitJahr = t.slice(0, 4) !== tag(0, jetzt).slice(0, 4);
  return "Am " + d.toLocaleDateString("de-DE", { day: "numeric", month: "long", year: mitJahr ? "numeric" : undefined, timeZone: "UTC" });
}

/** Zahl in deutscher Schreibweise: zahl(1234.5, 1) → "1.234,5". Fehlt der Wert, ein Strich. */
export function zahl(x: number | string | null | undefined, stellen = 0) {
  if (x == null || Number.isNaN(Number(x))) return "–";
  return Number(x).toLocaleString("de-DE", { minimumFractionDigits: stellen, maximumFractionDigits: stellen });
}

/** Große Zahlen in Worten: 16234000 → "16,2 Millionen", 1200000000 → "1,2 Milliarden". Darunter wie `zahl`. */
export function gross(x: number | null | undefined) {
  if (x == null || Number.isNaN(Number(x))) return "–";
  if (x >= 1e9) return zahl(x / 1e9, 1) + " Milliarden";
  if (x >= 1e6) return zahl(x / 1e6, 1) + " Millionen";
  return zahl(x);
}

/** Wie viele von zehn: 90,1 Prozent → 9. */
export const vonZehn = (anteil: number) => Math.round(anteil / 10);

/**
 * Wie viele Halte, im Satz: „9 von 10“. Gerundet zehn von zehn heißt „fast allen“, denn manche kamen zu spät; „allen“
 * nur, wenn es stimmt. nominativ: „fast alle Umstiege klappten“ statt „bei fast allen Halten“.
 */
export function zehntel(anteil: number, { nominativ = false } = {}) {
  const n = vonZehn(anteil), alle = nominativ ? "alle" : "allen";
  if (n >= 10) return anteil >= 99.95 ? alle : `fast ${alle}`;
  return n <= 0 ? "weniger als 1 von 10" : `${n} von 10`;
}

/** Die mittlere Verspätung nach „kam im Schnitt“: ["2,3 Minuten", "später als geplant"], ["pünktlich", "an"] oder „früher“. */
export function gegenPlan(mittel: number): [fett: string, rest: string] {
  if (Math.abs(mittel) < 0.05) return ["pünktlich", "an"];
  return [`${zahl(Math.abs(mittel), 1)} Minuten`, mittel > 0 ? "später als geplant" : "früher als geplant"];
}

/**
 * Ob in einer Stunde zu wenig hielt für eine Aussage: ein paar Halte in der Nacht gegen Tausende am Tag. n: Halte mit
 * gemeldeter Zeit, meiste: die der vollsten Stunde. Ab 200 Halten sagt eine Stunde immer etwas.
 */
export const zuWenig = (n: number, meiste: number) => (n < 200 && n < meiste / 20) || (n < 20 && n < meiste / 3);
