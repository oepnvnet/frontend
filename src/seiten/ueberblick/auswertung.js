// Formt die Antworten des Servers für den Überblick: den Pivot je Stunde (CSV, /erkunden/pivot) und die Orte
// (/erkunden/orte). Alle Anteile beziehen sich auf die Halte mit Echtzeit, wie die Pünktlichkeit des Servers.

import { csv } from "../../lib/daten.js";
import { pfad } from "../../lib/weg.svelte.js";

/** Bis zu so vielen Minuten Verspätung zählt ein Halt als pünktlich. */
export const TOLERANZ = 5;
/** Grenze zwischen „6 bis 15 Minuten“ und „mehr als 15“. */
export const SPAET = 15;
/** So viele Orte zeigen Karte und Verteilung, die mit den meisten Halten zuerst. */
export const ORTE_ANZAHL = 80;
/** Orte mit weniger Halten mit Echtzeit fallen heraus; ihr Anteil schwankt zu sehr. */
export const ORTE_MINDESTENS = 1000;

const zahlOder0 = (x) => (Number.isFinite(Number(x)) && x !== "" ? Number(x) : 0);

/**
 * Die Zeilen des Pivots je Stunde als Zahlen, nach der Zeit sortiert. Spaltennamen wie der Server sie schreibt.
 * Mit der Spalte „Tag“ (Pivot nach Tag und Stunde, für die letzten 24 Stunden) trägt jede Zeile ihren Tag.
 */
export function stundenAusPivot(text) {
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

const summe = (liste, feld) => liste.reduce((s, z) => s + z[feld], 0);

/**
 * Der ganze Tag aus dem Pivot mit 5 Minuten Toleranz; `textSpaet` ist derselbe Pivot mit 15 Minuten und darf fehlen.
 * `fortlaufend`: die Stunden sind die letzten 24 Stunden, nach der Zeit geordnet, nicht 0 bis 23 Uhr.
 * Ergebnis: { leer: true } ohne Halte mit Echtzeit, sonst { halte, mit, anteil, mittel, teile, verlauf }.
 */
export function tagAuswerten(text, textSpaet = null, { fortlaufend = false } = {}) {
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
  const mittel = gewicht ? mitMittel.reduce((s, z) => s + z.mittel * z.gefahren, 0) / gewicht : null;

  // Der zweite Pivot gilt nur, wenn er dieselben Halte zählt. Am laufenden Tag kann er einen anderen Stand haben.
  let bis15 = null;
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
export function teile({ mit, puenktlich, gefahren, ausgefallen, bis15 = null }) {
  const anteil = (n) => (100 * n) / mit;
  const liste = [{ name: "pünktlich", anteil: anteil(puenktlich), stufe: "gut" }];
  if (bis15 != null) {
    liste.push({ name: "6 bis 15 Minuten", anteil: anteil(bis15 - puenktlich), stufe: "zaeh" });
    liste.push({ name: "mehr als 15", anteil: anteil(gefahren - bis15), stufe: "schlecht" });
  } else {
    liste.push({ name: "mehr als 5 Minuten", anteil: anteil(gefahren - puenktlich), stufe: "zaeh" });
  }
  liste.push({ name: "ausgefallen", anteil: anteil(ausgefallen) });
  return liste.filter((t) => t.anteil > 0);
}

/**
 * Die Stunden für den Tagesverlauf: { stunde, anteil, last, halte }, last ist der Anteil an der vollsten Stunde.
 * Die Reihe läuft ab 0 Uhr bis zur ersten Stunde ohne Halte mit Echtzeit; am laufenden Tag endet sie so bei der
 * letzten ausgewerteten Stunde.
 */
export function verlauf(stunden) {
  const werte = [];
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
export function verlaufFortlaufend(stunden) {
  const werte = stunden.slice(-24).map((z) => ({ tag: z.tag, stunde: z.stunde, anteil: z.mit ? (100 * z.puenktlich) / z.mit : 0, halte: z.mit ? z.halte : 0 }));
  const voll = Math.max(1, ...werte.map((w) => w.halte));
  return werte.map((w) => ({ ...w, last: w.halte / voll }));
}

/**
 * Die Orte für Karte und Verteilung: die mit den meisten Halten zuerst, höchstens `anzahl`.
 * Die zehn größten tragen auf der Karte ihren Namen (gewicht 3), die nächsten fünfzehn sind etwas größer.
 * `bahnhof` ist der Halt mit den meisten Halten im Ort, zu ihm führt die Wahl eines Orts.
 */
export function orteAuswerten(antwort, anzahl = ORTE_ANZAHL) {
  return (antwort?.orte ?? [])
    .filter((o) => o.puenktlichkeit != null && Number.isFinite(o.lat) && Number.isFinite(o.lon) && o.mit_echtzeit >= ORTE_MINDESTENS && o.bahnhof)
    .sort((a, b) => b.halte - a.halte)
    .slice(0, anzahl)
    .map((o, i) => ({ name: o.name, bahnhof: o.bahnhof, lon: o.lon, lat: o.lat, anteil: o.puenktlichkeit, gewicht: i < 10 ? 3 : i < 25 ? 2 : 1 }));
}

/** Ausschnitt der Achse für die Verteilung: mindestens 78 bis 98 Prozent, weiter, wenn ein Ort darüber hinaus liegt. */
export function achse(orte) {
  const werte = orte.map((o) => Math.round(o.anteil));
  if (!werte.length) return { von: 78, bis: 98 };
  return { von: Math.max(0, Math.min(78, Math.min(...werte) - 1)), bis: Math.min(100, Math.max(98, Math.max(...werte) + 1)) };
}

/** Wohin die Wahl eines Orts auf Karte und Verteilung führt: zur Stadt selbst, nicht zu ihrem größten Bahnhof. */
export const ortAdresse = (ort, tag) => pfad("ort", ort.name, { tag });
