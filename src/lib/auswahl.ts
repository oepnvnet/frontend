// Die Auswahl von Erkunden und Abfrage: Zeitraum, Kennzahl, Toleranz, Bedingungen und (in der Abfrage) wonach
// aufgeteilt wird. Sie steht in der Adresse (weg.svelte.ts); hier wird sie gelesen und für den Server geformt.
//
//   /erkunden?von=2026-12-10&bis=2026-12-16&kennzahl=mittel&gattung=ICE&gattung=IC&nicht_bundesland=Bayern
//   /abfrage?je=linie,stunde&linie=RE4+·+DB+Regio+NRW

import { liste, type Angaben, type Frage } from "./weg.svelte.ts";
import { ausschnitt, tag } from "./zeit.ts";
import type { Bedingung } from "./antworten.ts";

/** Was gewählt ist. von und bis leer: „Heute“. */
export interface Auswahl { von: string; bis: string; kennzahl: string; toleranz: number; bedingungen: Bedingung[]; je: string[] }

type Operator = Bedingung["operator"];

/** Kennzahl und Toleranz, wenn die Adresse sie nicht nennt (wie VORGABEN in weg.svelte.ts). */
export const VORGABE = { kennzahl: "puenktlichkeit", toleranz: 5 };

/** Toleranzen zur Wahl, in Minuten. */
export const TOLERANZEN = [1, 2, 3, 5, 10, 15];

/** So viele Dimensionen nimmt eine Abfrage zum Aufteilen. */
export const JE_HOECHSTENS = 3;

const TAG = /^\d{4}-\d{2}-\d{2}$/;
const SCHLUESSEL = /^[a-z][a-z0-9_]*$/;
// Parameter von Erkunden und Abfrage, die keine Bedingung sind. Alles andere, was das Verzeichnis als Dimension kennt
// (auch stunde und tag, die auf anderen Seiten Eigenes heißen), ist hier eine Bedingung.
const EIGENE = new Set(["von", "bis", "kennzahl", "toleranz", "je", "liste"]);

/**
 * Liest die Auswahl aus der Frage der Adresse. dimensionen: die Schlüssel, die der Server kennt (Verzeichnis);
 * andere Parameter zählen nicht als Bedingung. Ergebnis: { von, bis, kennzahl, toleranz, bedingungen, je }.
 * von und bis sind leer, wenn „Heute“ gilt. bedingungen: [{ dimension, operator: "ist"|"ist_nicht", werte }].
 */
export function leseAuswahl(frage: Frage = {}, { dimensionen = [], kennzahlen = [], jetzt = new Date() }: { dimensionen?: string[]; kennzahlen?: string[]; jetzt?: Date } = {}): Auswahl {
  const heute = tag(0, jetzt);
  const istTag = (w: Frage[string]): w is string => TAG.test((w ?? "") as string) && w! <= heute;
  let von = istTag(frage.von) ? frage.von : "";
  let bis = istTag(frage.bis) ? frage.bis : von;
  if (!von && bis) von = bis;
  if (von > bis) [von, bis] = [bis, von];
  const kennzahl = kennzahlen.includes(frage.kennzahl as string) ? frage.kennzahl as string : VORGABE.kennzahl;
  const t = Number(frage.toleranz);
  const toleranz = TOLERANZEN.includes(t) ? t : VORGABE.toleranz;
  const bekannt = new Set(dimensionen);
  const bedingungen: Bedingung[] = [];
  for (const k of Object.keys(frage)) {
    const nicht = k.startsWith("nicht_");
    const dimension = nicht ? k.slice(6) : k;
    if (EIGENE.has(k) || !SCHLUESSEL.test(dimension) || !bekannt.has(dimension)) continue;
    const werte = liste(frage[k]);
    if (werte.length) bedingungen.push({ dimension, operator: nicht ? "ist_nicht" : "ist", werte });
  }
  bedingungen.sort((a, b) => a.dimension.localeCompare(b.dimension) || a.operator.localeCompare(b.operator));
  const je = [...new Set(String(frage.je ?? "").split(",").map((s) => s.trim()).filter((s) => bekannt.has(s)))].slice(0, JE_HOECHSTENS);
  return { von, bis, kennzahl, toleranz, bedingungen, je };
}

/** Der Parameter einer Bedingung in der Adresse: „gattung“ oder „nicht_gattung“. */
export const parameter = (dimension: string, operator: Operator = "ist") => (operator === "ist_nicht" ? "nicht_" : "") + dimension;

/** Werte für setze(): eine Bedingung um einen Wert ergänzen. Steht der Wert schon in der Gegenrichtung, wechselt er. */
export function mitWert(frage: Frage, dimension: string, operator: Operator, wert: string): Record<string, string[]> {
  const hier = parameter(dimension, operator), dort = parameter(dimension, operator === "ist" ? "ist_nicht" : "ist");
  const werte = liste(frage[hier]);
  return { [hier]: werte.includes(wert) ? werte : [...werte, wert], [dort]: liste(frage[dort]).filter((w) => w !== wert) };
}

/** Werte für setze(): einen Wert aus einer Bedingung nehmen. */
export const ohneWert = (frage: Frage, dimension: string, operator: Operator, wert: string): Angaben => {
  const k = parameter(dimension, operator);
  return { [k]: liste(frage[k]).filter((w) => w !== wert) };
};

/** Werte für setze(): alle Bedingungen weg. */
export const ohneBedingungen = (auswahl: Auswahl): Angaben =>
  Object.fromEntries(auswahl.bedingungen.map((b) => [parameter(b.dimension, b.operator), ""]));

/** Die Zeiträume zur Wahl. Ohne von und bis gilt „Heute“. */
export function zeitraeume(jetzt = new Date()) {
  const gestern = tag(-1, jetzt);
  return [
    { wert: "heute", name: "Heute", von: "", bis: "" },
    { wert: "gestern", name: "Gestern", von: gestern, bis: gestern },
    { wert: "woche", name: "7 Tage", von: tag(-7, jetzt), bis: gestern },
    { wert: "monat", name: "30 Tage", von: tag(-30, jetzt), bis: gestern },
  ];
}

/** Welche Wahl zum Zeitraum der Auswahl passt; ein anderer Zeitraum ist „zeitraum“. */
export function zeitraumArt(auswahl: Auswahl, jetzt = new Date()) {
  return zeitraeume(jetzt).find((z) => z.von === auswahl.von && z.bis === auswahl.bis)?.wert ?? "zeitraum";
}

/**
 * Was jede Frage an den Server mitnimmt: Zeitraum (oder die letzten 24 Stunden, wenn `fenster`), Toleranz und
 * Bedingungen. Ohne Zeitraum gilt der laufende Tag.
 */
export function serverAuswahl(auswahl: Auswahl, fenster = false, jetzt = new Date()) {
  const zeit = auswahl.von ? { von: auswahl.von, bis: auswahl.bis } : ausschnitt(tag(0, jetzt), fenster, jetzt);
  return { ...zeit, toleranz_min: auswahl.toleranz, filter: auswahl.bedingungen };
}

/** Ob die Auswahl einen einzelnen Tag (oder die letzten 24 Stunden) zeigt. */
export const einTag = (auswahl: Auswahl) => auswahl.von === auswahl.bis;

/**
 * Fern- oder Nahverkehr aus den Bedingungen: „Fernverkehr“, „Nahverkehr“ oder "" für alle. „ohne Fernverkehr“
 * (aus einem alten Verweis) ist Nahverkehr und umgekehrt.
 */
export function verkehrAus(auswahl: Auswahl) {
  const b = auswahl.bedingungen.find((x) => x.dimension === "bereich" && x.werte.length === 1);
  if (!b) return "";
  const andere: Partial<Record<string, string>> = { Fernverkehr: "Nahverkehr", Nahverkehr: "Fernverkehr" };
  return b.operator === "ist" ? b.werte[0] : andere[b.werte[0]] ?? "";
}

/** Die Kennzahlen in Worten, die ein Mensch ohne Fachsprache versteht. */
export const KENNZAHL_NAMEN: Partial<Record<string, string>> = {
  puenktlichkeit: "Pünktlichkeit",
  mittel: "Verspätung im Schnitt",
  p90: "Höchste Verspätung bei 9 von 10",
  ausfall: "Ausfälle",
  echtzeitanteil: "Anteil mit gemeldeter Zeit",
  halte: "Zahl der Halte",
};

const kurz = (t: string) => new Date(t + "T12:00:00Z").toLocaleDateString("de-DE", { day: "numeric", month: "numeric", timeZone: "UTC" });

/** Ein eigener Zeitraum in Worten: „1.12. bis 3.12.“, ein einzelner Tag „1.12.“. */
export const zeitraumName = (a: { von: string; bis: string }) => (a.von === a.bis ? kurz(a.von) : `${kurz(a.von)} bis ${kurz(a.bis)}`);

/** Eine Abweichung von der Vorgabe; weg liefert die Werte für setze(), die sie herausnehmen. */
export interface Abweichung { schluessel: string; text: string; titel?: string; weg: (frage: Frage) => Angaben }

/**
 * Was von der Vorgabe abweicht, je als { schluessel, text, weg(frage) }: weg liefert die Werte für setze(), die es
 * herausnehmen. Reihenfolge: Bedingungen, Verkehr, Kennzahl, Toleranz, Aufteilung.
 */
export function gewaehltText(auswahl: Auswahl, { dimName = (k: string) => k, je = false } = {}) {
  const aus: Abweichung[] = [];
  for (const b of auswahl.bedingungen) {
    for (const w of b.werte) {
      const nicht = b.operator === "ist_nicht";
      const text = b.dimension === "bereich" ? `${nicht ? "ohne" : "nur"} ${w}` : `${nicht ? "ohne " : ""}${w}`;
      aus.push({ schluessel: `${parameter(b.dimension, b.operator)}=${w}`, text, titel: dimName(b.dimension), weg: (f) => ohneWert(f, b.dimension, b.operator, w) });
    }
  }
  if (auswahl.kennzahl !== VORGABE.kennzahl) {
    aus.push({ schluessel: "kennzahl", text: KENNZAHL_NAMEN[auswahl.kennzahl] ?? auswahl.kennzahl, weg: () => ({ kennzahl: "" }) });
  }
  if (auswahl.kennzahl === "puenktlichkeit" && auswahl.toleranz !== VORGABE.toleranz) {
    aus.push({ schluessel: "toleranz", text: `pünktlich bis ${auswahl.toleranz} ${auswahl.toleranz === 1 ? "Minute" : "Minuten"}`, weg: () => ({ toleranz: "" }) });
  }
  if (je) {
    for (const d of auswahl.je) aus.push({ schluessel: `je=${d}`, text: `je ${dimName(d)}`, weg: () => ({ je: auswahl.je.filter((x) => x !== d).join(",") }) });
  }
  return aus;
}
