// Erkunden: was die Seite aus den Antworten von /erkunden/abfrage, /erkunden/karte und /muster/gleiswechsel sagt.

import { prozent, stufe } from "@oepnvnet/style";
import { mitWert } from "../../lib/auswahl.ts";
import { pfad, type Frage } from "../../lib/weg.svelte.ts";
import { gross, zahl } from "../../lib/zeit.ts";
import { zugGesagt } from "../../lib/zuege.ts";
import type { Kartenort, Stufe, Verlaufswert } from "@oepnvnet/style";
import type { Bedingung, Dimension, Erkundet, Gleiswechsel, Kartenbahnhof, Verzeichnis, Werteliste } from "../../lib/antworten.ts";
import type { Kopfsatz, Stueck, Zeile } from "../../lib/typen.ts";

const wert = (d: Erkundet | null | undefined, k: string) => d?.kacheln?.find((x) => x.kennzahl === k)?.wert ?? null;

/**
 * Die Überschrift für die gewählte Kennzahl in Alltagssprache, in drei Teilen, damit die Zahl ihre Farbe bekommt:
 * { vorne, zahl, hinten, stufe }. vorn: wann und was, wie „Heute“ oder „RE5: gestern“ (zeitWort und wasWort aus
 * abfrage.ts). null, wenn die Kennzahl keinen Wert hat.
 */
export function kopfsatz(d: Erkundet | null | undefined, kennzahl: string, toleranz: number, vorn = ""): Kopfsatz | null {
  const w = wert(d, kennzahl);
  if (w == null) return null;
  const v = vorn ? vorn + " " : "";
  switch (kennzahl) {
    case "puenktlichkeit": return {
      vorne: vorn ? `${vorn} waren Bus und Bahn bei ` : "Bus und Bahn waren bei ", zahl: `${Math.round(w)} von 100 Halten`, stufe: stufe(w),
      hinten: toleranz === 5 ? " pünktlich." : ` höchstens ${toleranz} ${toleranz === 1 ? "Minute" : "Minuten"} zu spät.`,
    };
    case "mittel": return { vorne: vorn ? `${vorn} kamen Bus und Bahn im Schnitt ` : "Im Schnitt kamen Bus und Bahn ", zahl: `${zahl(w, 1)} Minuten`, hinten: " später als geplant.", stufe: "" };
    case "p90": return { vorne: vorn ? `${vorn} waren Bus und Bahn bei 9 von 10 Halten höchstens ` : "Bei 9 von 10 Halten waren Bus und Bahn höchstens ", zahl: `${zahl(w, 1)} Minuten`, hinten: " zu spät.", stufe: "" };
    case "ausfall": return { vorne: vorn ? `${vorn} fielen ` : "Es fielen ", zahl: `${zahl(w, 1)} von 100 Halten`, hinten: " aus.", stufe: "" };
    case "echtzeitanteil": return { vorne: vorn ? `${vorn} wurde für ` : "Für ", zahl: `${Math.round(w)} von 100 Halten`, hinten: " die tatsächliche Zeit gemeldet.", stufe: "" };
    case "halte": return { vorne: vorn ? `${vorn}: ` : "", zahl: `${gross(w)} Halte`, hinten: ".", stufe: "" };
    default: return { vorne: v, zahl: zahl(w, 1), hinten: "", stufe: "" };
  }
}

/** Was sonst auffällt, in Alltagssprache, in Stücken [Text, fett]: Verspätung im Schnitt und Ausfälle. */
export function nebensatz(d: Erkundet | null | undefined, kennzahl: string) {
  const teile: Stueck[] = [];
  const mittel = wert(d, "mittel");
  if (kennzahl !== "mittel" && mittel != null) teile.push(["Im Schnitt kamen sie "], [`${zahl(mittel, 1)} Minuten`, true], [" später als geplant."]);
  const ausfall = wert(d, "ausfall");
  if (kennzahl !== "ausfall" && ausfall != null && ausfall >= 0.1) teile.push([teile.length ? " " : ""], [`${zahl(ausfall, 1)} von 100`, true], [" Halten fielen aus."]);
  return teile;
}

/** Die Grundlage für „So wurde gerechnet“: was pünktlich heißt und welche Halte zählen. */
export function grundlageSatz(d: Erkundet | null | undefined, toleranz: number) {
  const halte = wert(d, "halte") ?? d?.halte;
  const mit = wert(d, "echtzeitanteil");
  const teile: string[] = [];
  teile.push(`Pünktlich heißt: höchstens ${toleranz} ${toleranz === 1 ? "Minute" : "Minuten"} später als im Fahrplan. Fällt ein Halt aus, zählt er als unpünktlich.`);
  if (halte != null && mit != null) teile.push(`Gezählt sind nur Halte, für die die tatsächliche Zeit gemeldet wurde: ${prozent(mit, 1)} von ${gross(halte)}.`);
  else if (halte != null) teile.push(`Gezählt sind ${gross(halte)} Halte.`);
  return teile.join(" ");
}

// Rahmen um Deutschland: Halte im Ausland (Basel, Amsterdam, Wien) lägen neben der Karte
const IN_DEUTSCHLAND = (b: Kartenbahnhof) => b.lon >= 5.8 && b.lon <= 15.1 && b.lat >= 47.2 && b.lat <= 55.1;

/** So viele Bahnhöfe zeigt die Karte, die mit den meisten Halten zuerst. */
export const KARTE_ANZAHL = 80;

/** Ein Wert der Kennzahl, wie er dasteht: „91,2 %“, „4,3 min“, „12.345“. */
export function wertText(kennzahl: string, w: number | null | undefined) {
  if (w == null) return "–";
  if (kennzahl === "halte") return gross(w);
  if (kennzahl === "mittel" || kennzahl === "p90") return `${zahl(w, 1)} min`;
  return prozent(w, 1);
}

/** Was die Seite vom Verzeichnis braucht, um eine Kennzahl zu nennen und zu ordnen. */
type Kennzahlen = Pick<Verzeichnis, "kennzahlen"> | null | undefined;

/** Ob höhere Werte besser sind; aus dem Verzeichnis, sonst nach dem Schlüssel. */
const hoeherBesser = (k: string, vz: Kennzahlen) => vz?.kennzahlen?.find((x) => x.schluessel === k)?.hoeher_besser ?? !["mittel", "p90", "ausfall"].includes(k);

/**
 * Die Bahnhöfe von /erkunden/karte für die Deutschlandkarte; die zehn größten tragen ihren Namen. Trägt ein Name
 * mehrere Stationen (etwa zweimal „Pasing“), bleibt die mit den meisten Halten; ein Klick wählt ohnehin den Namen.
 * Für eine andere Kennzahl als die Pünktlichkeit trägt jeder Ort seine Stufe nach Vierteln: das beste Viertel gut,
 * das schlechteste schlecht, die Mitte dazwischen; `legende` sagt das unter der Karte. Ohne Kennzahl: wie bisher.
 */
export function kartenOrte(antwort: { bahnhoefe: Kartenbahnhof[] } | null | undefined, anzahl = KARTE_ANZAHL, kennzahl = "puenktlichkeit", vz: Kennzahlen = null): (Kartenort & { anteil: number })[] {
  const gesehen = new Set<string>();
  const orte = (antwort?.bahnhoefe ?? [])
    .filter((b) => b.kennzahl != null && Number.isFinite(b.lat) && Number.isFinite(b.lon) && IN_DEUTSCHLAND(b))
    .sort((a, b) => b.halte - a.halte)
    .filter((b) => !gesehen.has(b.name) && gesehen.add(b.name))
    .slice(0, anzahl)
    .map((b, i) => ({ name: b.name, lon: b.lon, lat: b.lat, anteil: b.kennzahl!, gewicht: i < 10 ? 3 : i < 25 ? 2 : 1, rang: b.halte }));
  if (kennzahl === "puenktlichkeit") return orte;
  const besser = hoeherBesser(kennzahl, vz);
  const werte = orte.map((o) => o.anteil).sort((a, b) => a - b);
  const viertel = (q: number) => werte[Math.min(werte.length - 1, Math.floor(q * (werte.length - 1)))];
  const [unten, oben] = [viertel(0.25), viertel(0.75)];
  return orte.map((o) => {
    const gut = besser ? o.anteil >= oben : o.anteil <= unten;
    const schlecht = besser ? o.anteil <= unten : o.anteil >= oben;
    return { ...o, stufe: gut && !schlecht ? "gut" : schlecht && !gut ? "schlecht" : "zaeh", text: wertText(kennzahl, o.anteil) };
  });
}

/** Was die Farben der Karte bei einer anderen Kennzahl heißen; null für die Pünktlichkeit (die Karte sagt es selbst). */
export function kartenLegende(kennzahl: string, vz: Kennzahlen = null): { stufe: Stufe; text: string }[] | null {
  if (kennzahl === "puenktlichkeit") return null;
  const name = vz?.kennzahlen?.find((x) => x.schluessel === kennzahl)?.name ?? kennzahl;
  return [{ stufe: "gut", text: `${name}: bestes Viertel` }, { stufe: "zaeh", text: "Mitte" }, { stufe: "schlecht", text: "schlechtestes Viertel" }];
}

/**
 * Die Tage des Verlaufs für den Baustein Verlauf: [{ zeit, wert, text, blass }]; leer bei weniger als zwei Tagen.
 * Pünktlichkeit als Anteil (gefärbt), andere Kennzahlen als Wert. Tage mit wenig Daten sind blass.
 */
export function tageVerlauf(d: Erkundet | null | undefined, kennzahl: string) {
  if (d?.verlauf_stufe !== "tag") return [];
  const tage = (d.verlauf ?? []).map((v) => ({
    zeit: String(v.wert).slice(0, 10),
    wert: kennzahl === "halte" ? v.halte : v.kennzahl,
    text: wertText(kennzahl, kennzahl === "halte" ? v.halte : v.kennzahl),
    blass: !!v.wenig_daten,
  }));
  return tage.length >= 2 ? tage : [];
}

/** Die Seite, zu der ein Wert einer Dimension führt: Halt und Ort, Linie, Zug auf ihre Seite, sonst Erkunden mit ihm. */
export function wertZiel(dimension: string, wert: string, frage: Frage = {}) {
  if (dimension === "bahnhof" || dimension === "gemeinde") return pfad("ort", wert);
  if (dimension === "linie") return pfad("linie", wert);
  if (dimension === "zugnummer") return pfad("zug", wert);
  return pfad("erkunden", { ...frage, ...mitWert(frage, dimension, "ist", wert) });
}

/** Die Frage nach einer Liste: Dimensionen mit festen Stufen ganz und in ihrer Folge, andere die schlechtesten. */
export function listenFrage(dim: Pick<Dimension, "schluessel" | "werte">, vz: Pick<Verzeichnis, "liste_max"> | null | undefined) {
  const stufen = dim?.werte === "stufen";
  return { dimension: dim.schluessel, anzahl: vz?.liste_max ?? 200, reihenfolge: stufen ? "meiste" : "schlechteste", suche: "" };
}

/** Alltagssprachlicher Name einer Dimension (bis der Server „Gattung“ umbenennt). */
export const dimLabel = (dim: { schluessel: string; name?: string } | null | undefined) => (dim?.schluessel === "gattung" ? "Zugart" : dim?.name ?? dim?.schluessel ?? "");

const ZEIT_STUFEN = new Set(["wochentag", "stunde", "tag", "wetter"]);
const GATTUNG_NAMEN: Partial<Record<string, string>> = { "Fernzug sonstige": "andere Fernzüge", "Regionalzug sonstige": "andere Regionalzüge" };

/**
 * Die Zeilen einer Liste aus /erkunden/abfrage für die Balkenliste: { zeilen, ordnung, ohne }. Zeit- und Wetterstufen
 * stehen in ihrer natürlichen Folge, alles andere nach Wert geordnet (bei Pünktlichkeit unpünktlichste zuerst).
 * Werte mit wenig Daten fehlen (ohne: wie viele), außer bei Zeitstufen. Jede Zeile führt weiter (wertZiel).
 */
export function listenZeilen(liste: Werteliste | null | undefined, dim: Pick<Dimension, "schluessel" | "werte" | "stufen">, kennzahl: string, frage: Frage = {}) {
  const stufen = dim?.werte === "stufen" ? dim.stufen ?? [] : null;
  const zeitFolge = stufen && ZEIT_STUFEN.has(dim.schluessel);
  let eintraege = liste?.eintraege ?? [];
  const ohne = zeitFolge ? 0 : eintraege.filter((e) => e.wenig_daten || e.kennzahl == null).length;
  if (!zeitFolge) eintraege = eintraege.filter((e) => !e.wenig_daten && e.kennzahl != null);
  else eintraege = [...eintraege].sort((a, b) => stufen.indexOf(a.wert) - stufen.indexOf(b.wert));
  const zeilen = eintraege.map((e): Zeile => {
    const w = kennzahl === "halte" ? e.halte : e.kennzahl;
    const name = dim.schluessel === "gattung" ? (GATTUNG_NAMEN[e.wert] ?? e.wert) : dim.schluessel === "zugnummer" ? zugGesagt(e.wert) : e.wert;
    return { name, wert: w ?? 0, text: wertText(kennzahl, w), stufe: kennzahl === "puenktlichkeit" && w != null ? stufe(w) : undefined, href: wertZiel(dim.schluessel, e.wert, frage) };
  });
  const ordnung: "gegeben" | "aufsteigend" | "absteigend" = zeitFolge ? "gegeben" : ["puenktlichkeit", "echtzeitanteil"].includes(kennzahl) ? "aufsteigend" : "absteigend";
  return { zeilen, ordnung, ohne, bis: ["puenktlichkeit", "ausfall", "echtzeitanteil"].includes(kennzahl) ? 100 : null };
}

/** Eine Liste als CSV (Semikolon, für Tabellenprogramme mit deutscher Einstellung), mit Kopfzeile. */
export function listenCsv(liste: Werteliste | null | undefined, dimName: string, kennzahlName: string) {
  const feld = (v: string | number) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const zeilen = [[dimName, kennzahlName, "Halte", "Halte mit gemeldeter Zeit"],
    ...(liste?.eintraege ?? []).map((e) => [e.wert, e.kennzahl == null ? "" : String(e.kennzahl).replace(".", ","), e.halte, e.mit_echtzeit])];
  // Die Markierung vorn (BOM) lässt Tabellenprogramme Umlaute richtig lesen
  return "\ufeff" + zeilen.map((z) => z.map(feld).join(";")).join("\r\n");
}

/**
 * Ob die Gleiswechsel zur Auswahl passen: /muster/gleiswechsel kennt als Bedingung nur einen einzelnen Bahnhof.
 * Mit anderen Bedingungen gälte die Zahl für alle Züge und täuschte.
 */
export const gleisPasst = (bedingungen: Bedingung[]) =>
  bedingungen.length === 0 || (bedingungen.length === 1 && bedingungen[0].dimension === "bahnhof" && bedingungen[0].operator === "ist" && bedingungen[0].werte.length === 1);

/** Der Satz zu den Gleiswechseln; "" ohne Daten. bahnhof: der eine gewählte Bahnhof oder "". */
export function gleisSatz(g: Gleiswechsel | null | undefined, bahnhof = "") {
  if (!g?.gefunden || !g.halte) return "";
  const wo = bahnhof ? ` in ${bahnhof}` : "";
  const schlimmster = !bahnhof && g.bahnhoefe?.length ? g.bahnhoefe.reduce((a, b) => (b.prozent > a.prozent ? b : a)) : null;
  return `${prozent(g.prozent, 1)} der Züge${wo} hielten an einem anderen Gleis als geplant` +
    (schlimmster ? `, am häufigsten in ${schlimmster.bahnhof} mit ${prozent(schlimmster.prozent, 0)}` : "") + ".";
}

/**
 * Die Gleiswechsel als Bild: { stunden (je Stunde der Anteil, für Verlauf; Stunden mit weniger als min_halte Halten
 * blass), bahnhoefe (die mit dem größten Anteil, für Balkenliste; jeder führt zu seiner Seite) }. Leer ohne Daten.
 */
export function gleisBild(g: Gleiswechsel | null | undefined): { stunden: Verlaufswert[]; bahnhoefe: Zeile[] } {
  if (!g?.gefunden || !g.halte) return { stunden: [], bahnhoefe: [] };
  const min = g.min_halte ?? 0;
  const je = new Map((g.stunden ?? []).map((s) => [s.stunde, s]));
  const stunden = Array.from({ length: 24 }, (_, h) => {
    const s = je.get(h);
    return { zeit: String(h).padStart(2, "0"), wert: s?.halte ? s.prozent : null, text: s?.halte ? prozent(s.prozent, 1) : undefined, blass: !!s && s.halte < min };
  });
  const bahnhoefe = (g.bahnhoefe ?? []).map((b) => ({ name: b.bahnhof, wert: b.prozent, text: prozent(b.prozent, 0), href: pfad("ort", b.bahnhof) }));
  return { stunden: stunden.some((s) => s.wert != null) ? stunden : [], bahnhoefe };
}
