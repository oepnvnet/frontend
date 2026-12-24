// Abfrage: die Frage an POST /editor/abfrage und was die Seite aus der Antwort macht.

import { prozent, stufe } from "@oepnvnet/style";
import { mitWert, type Auswahl } from "../../lib/auswahl.ts";
import { gegenPlan, gross, tag, tagImSatz, zahl as deutsch, type Zeitraum } from "../../lib/zeit.ts";
import { linienName } from "../linie/linie.ts";
import { linieGenannt, zugGesagt } from "../../lib/zuege.ts";
import { wertZiel } from "../erkunden/erkunden.ts";
import { pfad, type Frage } from "../../lib/weg.svelte.ts";
import type { Kreuzzelle, Verlaufswert } from "@oepnvnet/style";
import type { Abfrageantwort, Bedingung, Eintrag, Erkundet, Kennzahl, Vorlage, Werteliste, Zelle } from "../../lib/antworten.ts";
import type { Stufenstueck, Zeile } from "../../lib/typen.ts";

/** Die Frage für /editor/abfrage aus der Auswahl und dem Zeitraum für den Server (serverAuswahl in lib/auswahl.ts). */
export function abfrage(auswahl: Auswahl, basis: Zeitraum & { filter: Bedingung[] }) {
  return { ...basis, kennzahl: auswahl.kennzahl, toleranz_min: auswahl.kennzahl === "puenktlichkeit" ? auswahl.toleranz : 0, dimensionen: auswahl.je };
}

/** Werte für setze(), wenn jemand eine Vorlage nimmt: ihre Kennzahl und wonach sie aufteilt. */
export function vorlageWerte(v: Vorlage) {
  return { kennzahl: v.frage?.kennzahl ?? "", je: (v.frage?.dimensionen ?? []).join(",") };
}

const zelle = (v: string | null | undefined) => `"${String(v ?? "").replace(/"/g, '""')}"`;
const zahl = (v: number | null) => (v == null ? "" : String(v).replace(".", ","));

/**
 * Die Antwort als CSV für Tabellenprogramme: Semikolon, Komma als Dezimalzeichen, BOM für Excel.
 * Je Zelle die Stufen der Dimensionen, der Wert, die Halte, die mit Echtzeit und ob es wenig Daten waren.
 */
export function alsCsv(a: Abfrageantwort) {
  const kopf = [...(a.dimensionen ?? []).map((d) => d.name), `${a.kennzahl.name}${a.kennzahl.einheit ? ` (${a.kennzahl.einheit})` : ""}`, "Halte", "mit gemeldeter Zeit", "wenige Halte"];
  const zeilen = [kopf.map(zelle).join(";")];
  for (const x of a.zellen?.length ? a.zellen : a.gesamt ? [a.gesamt] : []) {
    zeilen.push([...(a.zellen?.length ? x.stufen!.map(zelle) : []), zahl(x.wert), x.halte, x.mit_echtzeit, x.wenig_daten ? "ja" : "nein"].join(";"));
  }
  return "﻿" + zeilen.join("\r\n");
}

/** Dateiname der CSV: oepnv-net-puenktlichkeit-2026-12-16.csv, bei einem Zeitraum mit beiden Tagen. */
export const csvName = (a: Abfrageantwort) => `oepnv-net-${a.kennzahl.schluessel}-${a.von}${a.bis && a.bis !== a.von ? "-" + a.bis : ""}.csv`;

// ---------- Die gezeichnete Antwort ----------


/** So viele Zeilen zeigt die Tabelle höchstens: die mit den meisten Halten. */
export const TABELLE_ZEILEN = 40;
/** Hat die zweite Dimension mehr Werte als so viele, tauschen Zeilen und Spalten. */
export const TABELLE_SPALTEN = 12;

const text = (k: Kennzahl, w: number | null) => (w == null ? "–" : k.schluessel === "halte" ? gross(w) : k.einheit === "%" ? prozent(w, 1) : `${deutsch(w, 1)}${k.einheit ? " " + k.einheit : ""}`);

/** Kurze Namen für die Köpfe der Tabelle: „Mo“ statt „Montag“, „7 Uhr“ statt „07 Uhr“. */
export function kurzName(dimension: string, wert: string) {
  if (dimension === "wochentag") return String(wert).slice(0, 2);
  if (dimension === "zugnummer") return zugGesagt(String(wert));
  if (dimension === "stunde") return String(wert).replace(/^0(\d)/, "$1");
  return wert;
}

/** Die Werte einer Dimension in der Antwort, geordnet: feste Stufen in ihrer Folge, Zeit nach Wert, sonst nach Halten. */
function folge(a: Abfrageantwort, i: number) {
  const d = a.dimensionen![i];
  const halte = new Map<string, number>();
  for (const z of a.zellen) halte.set(z.stufen[i], (halte.get(z.stufen[i]) ?? 0) + z.halte);
  const werte = [...halte.keys()];
  if (d.werte === "stufen" && d.stufen) return werte.sort((x, y) => d.stufen!.indexOf(x) - d.stufen!.indexOf(y));
  if (d.sortierung === "wert") return werte.sort((x, y) => String(x).localeCompare(String(y), "de", { numeric: true }));
  return werte.sort((x, y) => halte.get(y)! - halte.get(x)!);
}

/** Eine Zelle mit Wert. */
const hatWert = (z: Zelle): z is Zelle & { wert: number } => z.wert != null;

interface Stundenwert { zeit: string; wert: number; text: string; anteil: number }
/** Ein gezeichnetes Bild; anteil: die Kennzahl ist die Pünktlichkeit und trägt die Farben ihrer Stufen. */
export type Bild =
  | { art: "stunden"; anteil: boolean; werte: (Stundenwert | null)[]; ohne: number }
  | { art: "tage"; anteil: boolean; werte: Verlaufswert[] }
  | { art: "liste"; bis: number | null; ordnung?: "gegeben" | "aufsteigend" | "absteigend"; zeilen: Zeile[]; ohne: number }
  | { art: "tabelle"; ecke: string; gekuerzt: number; zeilen: Tabellenkopf[]; spalten: Tabellenkopf[]; werte: (Kreuzzelle | null)[][]; anteil: boolean };
interface Tabellenkopf { name: string; href: string }

/**
 * Die Antwort von /editor/abfrage als Bild: { art: "liste", zeilen } für eine Dimension (Balkenliste), { art: "tabelle",
 * zeilen, spalten, werte, ecke } für zwei (Kreuztabelle; die Dimension mit mehr Werten steht in den Zeilen, höchstens
 * TABELLE_ZEILEN mit den meisten Halten), { art: "liste" } mit verbundenen Namen für drei, null ohne Aufteilung.
 * Jeder Wert und jede Zelle führt weiter: auf seine Seite oder nach Erkunden mit den Bedingungen. frage: die Adresse.
 */
export function gezeichnet(a: Abfrageantwort | null | undefined, frage: Frage = {}): Bild | null {
  const dims = a?.dimensionen ?? [];
  if (!a || !dims.length || !a.zellen?.length) return null;
  const k = a.kennzahl;
  const anteil = k.schluessel === "puenktlichkeit";
  const ohneJe = { ...frage, je: "" };
  const mit = (werte: [dimension: string, wert: string][]) => werte.reduce<Frage>((f, [d, w]) => ({ ...f, ...mitWert(f, d, "ist", w) }), ohneJe);
  if (dims.length === 1 && dims[0].schluessel === "stunde") {
    // Stunden als Säulen über den Tag; Stunden mit wenig Daten bleiben leer
    const werte: (Stundenwert | null)[] = Array.from({ length: 24 }, () => null);
    for (const z of a.zellen) {
      const h = parseInt(z.stufen[0], 10);
      if (h >= 0 && h < 24 && z.wert != null && !z.wenig_daten) werte[h] = { zeit: String(h).padStart(2, "0"), wert: z.wert, text: text(k, z.wert), anteil: z.wert };
    }
    return { art: "stunden", anteil, werte, ohne: a.zellen.filter((z) => z.wert == null || z.wenig_daten).length };
  }
  if (dims.length === 1 && dims[0].schluessel === "tag") {
    const werte = folge(a, 0).map((t) => {
      const z = a.zellen.find((x) => x.stufen[0] === t);
      const d = String(t).slice(0, 10);
      return { zeit: d, wert: z?.wert ?? null, text: z?.wert == null ? undefined : text(k, z.wert), blass: !!z?.wenig_daten,
        href: pfad("erkunden", { ...ohneJe, von: d, bis: d }) };
    });
    return { art: "tage", anteil, werte };
  }
  if (dims.length === 1) {
    const zeitFolge = ["wochentag", "stunde", "tag", "wetter"].includes(dims[0].schluessel);
    const reihe = folge(a, 0);
    const je = new Map(a.zellen.map((z) => [z.stufen[0], z]));
    return {
      art: "liste", bis: k.einheit === "%" ? 100 : null,
      ordnung: zeitFolge ? "gegeben" : k.hoeher_besser ? "aufsteigend" : "absteigend",
      zeilen: reihe.map((w) => je.get(w)!).filter(hatWert).filter((z) => !z.wenig_daten).map((z) => ({
        name: dims[0].schluessel === "zugnummer" ? zugGesagt(z.stufen[0]) : z.stufen[0], wert: z.wert, text: text(k, z.wert), stufe: anteil ? stufe(z.wert) : undefined, href: wertZiel(dims[0].schluessel, z.stufen[0], ohneJe),
      })),
      ohne: a.zellen.filter((z) => z.wert == null || z.wenig_daten).length,
    };
  }
  if (dims.length === 2) {
    let [zi, si] = [0, 1];
    if (folge(a, 1).length > TABELLE_SPALTEN && folge(a, 1).length > folge(a, 0).length) [zi, si] = [1, 0];
    const halte = new Map<string, number>();
    for (const z of a.zellen) halte.set(z.stufen[zi], (halte.get(z.stufen[zi]) ?? 0) + z.halte);
    const zeilen = folge(a, zi).filter((w) => [...halte.keys()].sort((x, y) => halte.get(y)! - halte.get(x)!).slice(0, TABELLE_ZEILEN).includes(w));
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
  const gut = a.zellen.filter(hatWert).filter((z) => !z.wenig_daten);
  return {
    art: "liste", bis: k.einheit === "%" ? 100 : null, ohne: a.zellen.length - gut.length,
    zeilen: [...gut].sort((x, y) => (k.hoeher_besser ? x.wert - y.wert : y.wert - x.wert)).slice(0, 60).map((z) => ({
      name: z.stufen.map((w, i) => (dims[i].schluessel === "zugnummer" ? zugGesagt(w) : w)).join(" · "), wert: z.wert, text: text(k, z.wert), stufe: anteil ? stufe(z.wert) : undefined,
      href: pfad("erkunden", mit(dims.map((d, i) => [d.schluessel, z.stufen[i]] as [string, string]))),
    })),
  };
}

/** Ohne Aufteilung zeichnet die Seite den Tag: die Frage geht dann je Stunde an den Server, die Adresse bleibt schlicht. */
export const bildJe = (auswahl: Auswahl) => (auswahl.je.length ? auswahl.je : ["stunde"]);

const datum = (t: string, mitMonat = true) => new Date(t + "T12:00:00Z").toLocaleDateString("de-DE", { day: "numeric", month: mitMonat ? "long" : undefined, timeZone: "UTC" });

/** Der Zeitraum am Satzanfang: „Heute“, „In den letzten 24 Stunden“, „Gestern“, „Am 3. Dezember“, „Vom 10. bis 16. Dezember“. */
export function zeitWort(auswahl: Auswahl, mitFenster: boolean, jetzt = new Date()) {
  if (!auswahl.von) return mitFenster ? "In den letzten 24 Stunden" : "Heute";
  if (auswahl.von === auswahl.bis) return tagImSatz(auswahl.von, jetzt);
  const gleich = auswahl.von.slice(0, 7) === auswahl.bis.slice(0, 7);
  return `Vom ${gleich ? Number(auswahl.von.slice(8)) + "." : datum(auswahl.von)} bis ${datum(auswahl.bis)}`;
}

/** Was gewählt ist, kurz für den Satzanfang: „RE5“, „Köln Hbf und Bonn Hbf“; "" ohne Bedingung. */
export function wasWort(auswahl: Auswahl) {
  const ist = auswahl.bedingungen.filter((b) => b.operator === "ist" && b.dimension !== "bereich");
  // Linien kurz („RE5“); tragen zwei denselben kurzen Namen, steht der Betreiber dabei
  const kurz = ist.filter((b) => b.dimension === "linie").flatMap((b) => b.werte.map((w) => linienName(w).kurz));
  const name = (w: string) => {
    const l = linienName(w);
    return kurz.filter((k) => k === l.kurz).length > 1 && l.betreiber ? `${l.kurz} (${l.betreiber})` : l.kurz;
  };
  const werte = ist.flatMap((b) => b.werte.map((w) => (b.dimension === "linie" ? linieGenannt(name(w)) : b.dimension === "zugnummer" ? zugGesagt(w) : w)));
  if (!werte.length) return "";
  return werte.length <= 2 ? werte.join(" und ") : `${werte.slice(0, 2).join(", ")} und ${werte.length - 2} weitere`;
}

/**
 * Die Überschrift in Alltagssprache, in Stücken [Text, Stufe]: „Heute waren Bus und Bahn bei 97 von 100 Halten pünktlich.“ Mit Bedingung
 * vorn ihr Name: „RE5: gestern …“. a: Antwort von /editor/abfrage (gesamt.wert, kennzahl). null ohne Wert.
 */
export function kopfAbfrage(a: Abfrageantwort | null | undefined, auswahl: Auswahl, mitFenster: boolean, jetzt = new Date()): Stufenstueck[] | null {
  const w = a?.gesamt?.wert;
  if (w == null) return null;
  const was = wasWort(auswahl);
  const zeit = zeitWort(auswahl, mitFenster, jetzt);
  const vorn = was ? `${was}: ${zeit.charAt(0).toLowerCase()}${zeit.slice(1)}` : zeit;
  const n = Math.round(w);
  switch (a!.kennzahl?.schluessel) {
    case "puenktlichkeit": return [[`${vorn} waren Bus und Bahn bei `], [`${n} von 100 Halten`, stufe(w)], [" pünktlich."]];
    case "mittel": return [[`${vorn} kamen Bus und Bahn im Schnitt `], [gegenPlan(w)[0], ""], [` ${gegenPlan(w)[1]}.`]];
    case "p90": return [[`${vorn} waren Bus und Bahn bei 9 von 10 Halten höchstens `], [`${deutsch(w, 1)} Minuten`, ""], [" zu spät."]];
    case "ausfall": return [[`${vorn} fielen `], [`${deutsch(w, 1)} von 100 Halten`, ""], [" aus."]];
    case "echtzeitanteil": return [[`${vorn} wurde für `], [`${n} von 100 Halten`, ""], [" die tatsächliche Zeit gemeldet."]];
    case "halte": return [[`${vorn}: `], [`${gross(w)} Halte`, ""], ["."]];
    default: return [[`${vorn}: `], [deutsch(w, 1), ""], ["."]];
  }
}

const UHR = /^\d+ Uhr$/;

/** Der Satz unter dem Bild: wo es am besten und am schlechtesten lief, mit genug Daten; "" mit weniger als zwei Werten. */
export function besteSatz(a: Abfrageantwort | null | undefined) {
  const k = a?.kennzahl;
  const gut = (a?.zellen ?? []).filter(hatWert).filter((z) => !z.wenig_daten);
  if (!k || gut.length < 2 || !["puenktlichkeit", "mittel", "p90", "ausfall"].includes(k.schluessel)) return "";
  const hoeher = k.schluessel === "puenktlichkeit";
  const s = [...gut].sort((x, y) => (hoeher ? y.wert - x.wert : x.wert - y.wert));
  const name = (z: Zelle) => z.stufen.map((x, i) => kurzName(a!.dimensionen![i].schluessel, x)).map((x) => (UHR.test(x) ? `um ${x}` : x)).join(", ");
  return `Am besten: ${name(s[0])} (${text(k, s[0].wert)}). Am schlechtesten: ${name(s.at(-1)!)} (${text(k, s.at(-1)!.wert)}).`;
}

/**
 * Die Fragen zum Ausprobieren, jede mit einem Beispiel aus den Daten, das gleich ein Ergebnis zeigt:
 * [{ titel, beispiel, href }]. b: { linien: [zwei viel befahrene Linien], bahnhof, zug } aus beispiele(); fehlt etwas,
 * fehlt die Frage.
 */
export function beispielFragen(b: Partial<ReturnType<typeof beispiele>> | null | undefined, jetzt = new Date()) {
  const gestern = tag(-1, jetzt), woche = tag(-7, jetzt), monat = tag(-28, jetzt);
  const [l1, l2] = b?.linien ?? [];
  // Tragen beide Linien denselben kurzen Namen (RE1 zweier Betreiber), steht der Betreiber dabei
  const gleich = l1 && l2 && linienName(l1).kurz === linienName(l2).kurz;
  const nenne = (l: string) => (gleich ? `${linienName(l).kurz} (${linienName(l).betreiber})` : linienName(l).kurz);
  const aus: { titel: string; beispiel: string; href: string }[] = [];
  if (l1) aus.push({ titel: "Wie pünktlich ist eine Linie?", beispiel: `${linienName(l1).kurz} gestern, Stunde für Stunde`, href: pfad("abfrage", { von: gestern, bis: gestern, je: "stunde", linie: l1 }) });
  if (b?.bahnhof) aus.push({ titel: "Wie pünktlich ist ein Bahnhof?", beispiel: `${b.bahnhof} in der letzten Woche, je Verkehrsmittel`, href: pfad("abfrage", { von: woche, bis: gestern, je: "verkehrsmittel", bahnhof: b.bahnhof }) });
  if (b?.zug) aus.push({ titel: "Mein Zug", beispiel: `${zugGesagt(b.zug)} in den letzten vier Wochen, Tag für Tag`, href: pfad("abfrage", { von: monat, bis: gestern, je: "tag", zugnummer: b.zug }) });
  if (l1 && l2) aus.push({ titel: "Zwei Linien vergleichen", beispiel: `${nenne(l1)} und ${nenne(l2)} in der letzten Woche`, href: pfad("abfrage", { von: woche, bis: gestern, je: "linie", linie: [l1, l2] }) });
  aus.push({ titel: "Wann ist es am schlimmsten?", beispiel: "Stunde und Wochentag in den letzten vier Wochen", href: pfad("abfrage", { von: monat, bis: gestern, je: "stunde,wochentag" }) });
  aus.push({ titel: "Wo ist es am schlimmsten?", beispiel: "Bundesland und Verkehrsmittel gestern", href: pfad("abfrage", { von: gestern, bis: gestern, je: "bundesland,verkehrsmittel" }) });
  return aus;
}

/** Die Frage nach Beispielen: der ICE-Bahnhof und der ICE mit den meisten Halten am Vortag. */
export const beispielQuelleICE = (jetzt = new Date()) => ({
  kennzahl: "halte", toleranz_min: 5, von: tag(-1, jetzt), bis: tag(-1, jetzt), verlauf: false, kacheln: [],
  filter: [{ dimension: "gattung", operator: "ist", werte: ["ICE"] }],
  listen: [{ dimension: "bahnhof", anzahl: 1, reihenfolge: "meiste" }, { dimension: "zugnummer", anzahl: 1, reihenfolge: "meiste" }],
});

/** Die Frage nach Beispielen: die zwei Regionalexpress-Linien mit den meisten Halten am Vortag. */
export const beispielQuelleRE = (jetzt = new Date()) => ({
  kennzahl: "halte", toleranz_min: 5, von: tag(-1, jetzt), bis: tag(-1, jetzt), verlauf: false, kacheln: [],
  filter: [{ dimension: "gattung", operator: "ist", werte: ["RE"] }],
  listen: [{ dimension: "linie", anzahl: 6, reihenfolge: "meiste" }],
});

/**
 * Die Beispiele aus den beiden Antworten: { linien, bahnhof, zug }. Die zwei Linien tragen verschiedene Namen: dieselbe
 * Linie unter zwei Schreibweisen ihres Betreibers (RE1 der ODEG, server #78) ist kein Vergleich.
 */
export function beispiele(ice: Erkundet | null | undefined, re: Erkundet | null | undefined) {
  const liste = (d: Erkundet | null | undefined, dim: string) => d?.listen?.find((l) => l.dimension === dim)?.eintraege?.map((e) => e.wert) ?? [];
  const linien: string[] = [];
  for (const l of liste(re, "linie")) if (linien.length < 2 && !linien.some((x) => linienName(x).kurz === linienName(l).kurz)) linien.push(l);
  return { linien, bahnhof: liste(ice, "bahnhof")[0] ?? "", zug: liste(ice, "zugnummer")[0] ?? "" };
}

/** Die Linien des Bilds ohne Aufteilung: die drei pünktlichsten und die drei unpünktlichsten mit genug Daten. */
export const linienFrage = (basis: Zeitraum & { filter: Bedingung[] }) => ({
  ...basis, kennzahl: "puenktlichkeit", toleranz_min: 5, verlauf: false, kacheln: [],
  listen: [{ dimension: "linie", anzahl: 40, reihenfolge: "beste" }, { dimension: "linie", anzahl: 40, reihenfolge: "schlechteste" }],
});

/** So viele Halte mit gemeldeter Zeit braucht eine Linie am Tag, um als pünktlichste oder unpünktlichste zu gelten. */
export const LINIE_MIN_HALTE = 500;
/** Unter dieser Pünktlichkeit über einen ganzen Tag ist es ein Fehler im Datenstrom, kein Verkehr. */
export const LINIE_UNGLAUBHAFT = 20;

/**
 * Ob eine Linie als pünktlichste oder unpünktlichste gelten kann: genug Halte mit gemeldeter Zeit, und weder sie noch eine
 * andere Linie ihres Betreibers liegt unter LINIE_UNGLAUBHAFT. So fällt ein Betreiber mit kaputtem Datenstrom ganz heraus
 * (Ulm, SWU: die nächste Fahrt kommt unter derselben Kennung, alle Linien wirken verspätet). verdaechtig: Set der Betreiber.
 */
export const glaubhaft = (e: Eintrag, verdaechtig = new Set<string>()): e is Eintrag & { kennzahl: number } => e.kennzahl != null && !e.wenig_daten && (e.mit_echtzeit ?? 0) >= LINIE_MIN_HALTE
  && e.kennzahl >= LINIE_UNGLAUBHAFT && !verdaechtig.has(linienName(e.wert).betreiber);

// Rechtsformen fallen im Namen weg; sie sagen niemandem, welche Linie gemeint ist
const RECHTSFORM = /,?\s+(GmbH\s*&\s*Co\.?\s*KG|GmbH|mbH|AG|KG|e\.\s?V\.|AöR|SE)\b\.?/g;

/** Eine Linie, wie man sie sagt: „Linie 4, SWU Verkehr“, „RE7, National Express“. */
export function linieGesagt(wert: string) {
  const { kurz, betreiber } = linienName(wert);
  const name = /^\d+[a-zA-Z]?$/.test(kurz) ? `Linie ${kurz}` : kurz;
  const b = (betreiber ?? "").replace(RECHTSFORM, "").trim();
  return b ? `${name}, ${b}` : name;
}

/** { beste, schlechteste } als Zeilen der Balkenliste; jede Linie führt zu ihrer Seite. */
export function besteLinien(d: Erkundet | null | undefined, anzahl = 3) {
  const [beste, schlechte] = (d?.listen ?? []).filter((l) => l.dimension === "linie");
  const alle = [...(beste?.eintraege ?? []), ...(schlechte?.eintraege ?? [])];
  const verdaechtig = new Set(alle.filter((e) => e.kennzahl != null && e.kennzahl < LINIE_UNGLAUBHAFT && (e.mit_echtzeit ?? 0) >= LINIE_MIN_HALTE)
    .map((e) => linienName(e.wert).betreiber).filter(Boolean));
  const zeilen = (l: Werteliste | undefined): Zeile[] => (l?.eintraege ?? []).filter((e) => glaubhaft(e, verdaechtig)).slice(0, anzahl)
    .map((e) => ({ name: linieGesagt(e.wert), wert: e.kennzahl, text: prozent(e.kennzahl), stufe: stufe(e.kennzahl), href: pfad("linie", e.wert) }));
  return { beste: zeilen(beste), schlechteste: zeilen(schlechte) };
}

/** Die Frage an /erkunden/pivot: vorsummierte Zahlen je Wert der Dimensionen, für Tabellenprogramme. */
export function pivotFrage(auswahl: Auswahl, basis: Zeitraum & { filter: Bedingung[] }, pivotDimensionen: string[] = []) {
  const dims = auswahl.je.filter((d) => pivotDimensionen.includes(d));
  return { ...basis, toleranz_min: auswahl.toleranz, dimensionen: dims.length ? dims : ["tag"] };
}
