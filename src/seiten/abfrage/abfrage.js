// Abfrage: die Frage an POST /editor/abfrage und was die Seite aus der Antwort macht.

/** Die Frage für /editor/abfrage aus der Auswahl und dem Zeitraum für den Server (serverAuswahl in lib/auswahl.js). */
export function abfrage(auswahl, basis) {
  return { ...basis, kennzahl: auswahl.kennzahl, toleranz_min: auswahl.kennzahl === "puenktlichkeit" ? auswahl.toleranz : 0, dimensionen: auswahl.je };
}

/** Werte für setze(), wenn jemand eine Vorlage nimmt: ihre Kennzahl und wonach sie aufteilt. */
export function vorlageWerte(v) {
  return { kennzahl: v.frage?.kennzahl ?? "", je: (v.frage?.dimensionen ?? []).join(",") };
}

/** Die erste Bedingung einer Vorlage, die noch einen Wert braucht (etwa die Linie), oder "". */
export const offeneBedingung = (v) => (v.frage?.filter ?? []).find((f) => !f.werte?.length)?.dimension ?? "";

const zelle = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
const zahl = (v) => (v == null ? "" : String(v).replace(".", ","));

/**
 * Die Antwort als CSV für Tabellenprogramme: Semikolon, Komma als Dezimalzeichen, BOM für Excel.
 * Je Zelle die Stufen der Dimensionen, der Wert, die Halte, die mit Echtzeit und ob es wenig Daten waren.
 */
export function alsCsv(a) {
  const kopf = [...(a.dimensionen ?? []).map((d) => d.name), `${a.kennzahl.name}${a.kennzahl.einheit ? ` (${a.kennzahl.einheit})` : ""}`, "Halte", "mit Echtzeit", "wenig Daten"];
  const zeilen = [kopf.map(zelle).join(";")];
  for (const x of a.zellen?.length ? a.zellen : a.gesamt ? [a.gesamt] : []) {
    zeilen.push([...(a.zellen?.length ? x.stufen.map(zelle) : []), zahl(x.wert), x.halte, x.mit_echtzeit, x.wenig_daten ? "ja" : "nein"].join(";"));
  }
  return "﻿" + zeilen.join("\r\n");
}

/** Dateiname der CSV: oepnv-net-puenktlichkeit-2026-12-16.csv, bei einem Zeitraum mit beiden Tagen. */
export const csvName = (a) => `oepnv-net-${a.kennzahl.schluessel}-${a.von}${a.bis && a.bis !== a.von ? "-" + a.bis : ""}.csv`;
