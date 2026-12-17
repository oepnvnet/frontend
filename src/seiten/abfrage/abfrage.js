// Abfrage: die Frage an POST /editor/abfrage und was die Seite aus der Antwort macht.

import { prozent, stufe } from "@oepnvnet/style";
import { mitWert } from "../../lib/auswahl.js";
import { gross, zahl as deutsch } from "../../lib/zeit.js";
import { wertZiel } from "../erkunden/erkunden.js";
import { pfad } from "../../lib/weg.svelte.js";

/** Die Frage für /editor/abfrage aus der Auswahl und dem Zeitraum für den Server (serverAuswahl in lib/auswahl.js). */
export function abfrage(auswahl, basis) {
  return { ...basis, kennzahl: auswahl.kennzahl, toleranz_min: auswahl.kennzahl === "puenktlichkeit" ? auswahl.toleranz : 0, dimensionen: auswahl.je };
}

/** Werte für setze(), wenn jemand eine Vorlage nimmt: ihre Kennzahl und wonach sie aufteilt. */
export function vorlageWerte(v) {
  return { kennzahl: v.frage?.kennzahl ?? "", je: (v.frage?.dimensionen ?? []).join(",") };
}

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

// ---------- Die gezeichnete Antwort ----------


/** So viele Zeilen zeigt die Tabelle höchstens: die mit den meisten Halten. */
export const TABELLE_ZEILEN = 40;
/** Hat die zweite Dimension mehr Werte als so viele, tauschen Zeilen und Spalten. */
export const TABELLE_SPALTEN = 12;

const text = (k, w) => (w == null ? "–" : k.schluessel === "halte" ? gross(w) : k.einheit === "%" ? prozent(w, 1) : `${deutsch(w, 1)}${k.einheit ? " " + k.einheit : ""}`);

/** Kurze Namen für die Köpfe der Tabelle: „Mo“ statt „Montag“, „7 Uhr“ statt „07 Uhr“. */
export function kurzName(dimension, wert) {
  if (dimension === "wochentag") return String(wert).slice(0, 2);
  if (dimension === "stunde") return String(wert).replace(/^0(\d)/, "$1");
  return wert;
}

/** Die Werte einer Dimension in der Antwort, geordnet: feste Stufen in ihrer Folge, Zeit nach Wert, sonst nach Halten. */
function folge(a, i) {
  const d = a.dimensionen[i];
  const halte = new Map();
  for (const z of a.zellen) halte.set(z.stufen[i], (halte.get(z.stufen[i]) ?? 0) + z.halte);
  const werte = [...halte.keys()];
  if (d.werte === "stufen" && d.stufen) return werte.sort((x, y) => d.stufen.indexOf(x) - d.stufen.indexOf(y));
  if (d.sortierung === "wert") return werte.sort((x, y) => String(x).localeCompare(String(y), "de", { numeric: true }));
  return werte.sort((x, y) => halte.get(y) - halte.get(x));
}

/**
 * Die Antwort von /editor/abfrage als Bild: { art: "liste", zeilen } für eine Dimension (Balkenliste), { art: "tabelle",
 * zeilen, spalten, werte, ecke } für zwei (Kreuztabelle; die Dimension mit mehr Werten steht in den Zeilen, höchstens
 * TABELLE_ZEILEN mit den meisten Halten), { art: "liste" } mit verbundenen Namen für drei, null ohne Aufteilung.
 * Jeder Wert und jede Zelle führt weiter: auf seine Seite oder nach Erkunden mit den Bedingungen. frage: die Adresse.
 */
export function gezeichnet(a, frage = {}) {
  const dims = a?.dimensionen ?? [];
  if (!dims.length || !a.zellen?.length) return null;
  const k = a.kennzahl;
  const anteil = k.schluessel === "puenktlichkeit";
  const ohneJe = { ...frage, je: "" };
  const mit = (werte) => werte.reduce((f, [d, w]) => ({ ...f, ...mitWert(f, d, "ist", w) }), ohneJe);
  if (dims.length === 1) {
    const reihe = folge(a, 0);
    const je = new Map(a.zellen.map((z) => [z.stufen[0], z]));
    return {
      art: "liste", bis: k.einheit === "%" ? 100 : null,
      zeilen: reihe.map((w) => je.get(w)).filter((z) => z.wert != null && !z.wenig_daten).map((z) => ({
        name: z.stufen[0], wert: z.wert, text: text(k, z.wert), stufe: anteil ? stufe(z.wert) : undefined, href: wertZiel(dims[0].schluessel, z.stufen[0], ohneJe),
      })),
      ohne: a.zellen.filter((z) => z.wert == null || z.wenig_daten).length,
    };
  }
  if (dims.length === 2) {
    let [zi, si] = [0, 1];
    if (folge(a, 1).length > TABELLE_SPALTEN && folge(a, 1).length > folge(a, 0).length) [zi, si] = [1, 0];
    const halte = new Map();
    for (const z of a.zellen) halte.set(z.stufen[zi], (halte.get(z.stufen[zi]) ?? 0) + z.halte);
    const zeilen = folge(a, zi).filter((w) => [...halte.keys()].sort((x, y) => halte.get(y) - halte.get(x)).slice(0, TABELLE_ZEILEN).includes(w));
    const spalten = folge(a, si);
    const zelle = new Map(a.zellen.map((z) => [z.stufen[zi] + "\n" + z.stufen[si], z]));
    return {
      art: "tabelle", ecke: k.einheit, gekuerzt: halte.size > zeilen.length ? halte.size : 0,
      zeilen: zeilen.map((w) => ({ name: kurzName(dims[zi].schluessel, w), href: wertZiel(dims[zi].schluessel, w, ohneJe) })),
      spalten: spalten.map((w) => ({ name: kurzName(dims[si].schluessel, w), href: wertZiel(dims[si].schluessel, w, ohneJe) })),
      werte: zeilen.map((r) => spalten.map((c) => {
        const z = zelle.get(r + "\n" + c);
        return z && z.wert != null ? { wert: z.wert, blass: z.wenig_daten, href: pfad("erkunden", mit([[dims[zi].schluessel, r], [dims[si].schluessel, c]])) } : null;
      })),
      anteil,
    };
  }
  const gut = a.zellen.filter((z) => z.wert != null && !z.wenig_daten);
  return {
    art: "liste", bis: k.einheit === "%" ? 100 : null, ohne: a.zellen.length - gut.length,
    zeilen: [...gut].sort((x, y) => (k.hoeher_besser ? x.wert - y.wert : y.wert - x.wert)).slice(0, 60).map((z) => ({
      name: z.stufen.join(" · "), wert: z.wert, text: text(k, z.wert), stufe: anteil ? stufe(z.wert) : undefined,
      href: pfad("erkunden", mit(dims.map((d, i) => [d.schluessel, z.stufen[i]]))),
    })),
  };
}

/** Die Frage an /erkunden/pivot: vorsummierte Zahlen je Wert der Dimensionen, für Tabellenprogramme. */
export function pivotFrage(auswahl, basis, pivotDimensionen = []) {
  const dims = auswahl.je.filter((d) => pivotDimensionen.includes(d));
  return { ...basis, toleranz_min: auswahl.toleranz, dimensionen: dims.length ? dims : ["tag"] };
}
