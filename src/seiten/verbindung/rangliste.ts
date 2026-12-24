// Die Abfahrten als Rangliste: welche am verlässlichsten ankommt, in Gruppen mit einfachen Überschriften, je Zeile ein
// Satz zur Ankunft und je Tag eine Marke für den Tagestreifen aus @oepnvnet/style. zeilen kommen aus abfahrten().

import { stufe, stufeVerspaetung } from "@oepnvnet/style";
import { tagKurz, uhr, type Abfahrt, type Tagesfahrt } from "./abfahrten.ts";
import type { Streifentag, Stufe } from "@oepnvnet/style";
import type { Reisezeiten, Tagesart } from "../../lib/antworten.ts";
import type { Stufenstueck } from "../../lib/typen.ts";
import type { Reisefrage } from "./frage.ts";

/** Unter so vielen Tagen nennt die Seite keine verlässlichste Abfahrt, sie zeigt nur, wie es lief. */
export const WENIGE_TAGE = 3;
/** Unter so vielen Tagen sagt ein Hinweis, dass die Antwort noch unsicher ist (wie der Server: reise_zeiten_min_tage). */
export const GENUG_TAGE = 10;

/** Wie die Tage der Tagesart heißen: Einzahl, Mehrzahl, Mehrzahl im Nominativ („3 Werktage“). */
export const TAGE_WORT: Record<Tagesart, [einzahl: string, mehrzahl: string, nominativ: string]> = {
  werktag: ["Werktag", "Werktagen", "Werktage"],
  samstag: ["Samstag", "Samstagen", "Samstage"],
  sonntag: ["Sonntag", "Sonntagen", "Sonntage"],
  alle: ["Tag", "Tagen", "Tage"],
};
export const wort = (tagesart: Tagesart | undefined) => TAGE_WORT[tagesart!] ?? TAGE_WORT.alle;

const minuten = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));
const spaeter = (z: Abfahrt) => (z.meist == null ? Infinity : Math.max(0, z.meist - z.plan));
const spaetestens = (z: Abfahrt) => (z.laengste == null || z.nie ? Infinity : Math.max(0, z.laengste - z.plan));
// Fuhr an weniger als der Hälfte der Tage: kommt für die Empfehlung nicht in Frage
const selten = (z: Abfahrt, tage: number) => z.n < Math.ceil(tage / 2);

// Wie gut eine Abfahrt belegt ist: 5 von 5 Tagen sagen mehr als 3 von 3. Als wären je ein pünktlicher und ein
// unpünktlicher Tag schon dabei (Regel von Laplace): 3 von 3 ergibt 0,8, 5 von 5 0,86, 4 von 5 0,71.
const belegt = (z: Abfahrt) => (z.puenktlich + 1) / (z.n + 2);
const FOLGE: Record<Gruppenart, number> = { immer: 0, meist: 1, oft: 2 };

/**
 * Die Zeilen nach Verlässlichkeit: wer an einem Tag den Anschluss verpasste, steht hinter allen ohne; dann die Gruppe
 * (gruppe()), dann der Anteil pünktlicher Tage samt ihrer Zahl (belegt), dann wie viel später er meist ankam, dann wie spät
 * höchstens, dann die mit weniger Umstiegen, zuletzt die Abfahrt.
 */
export function ordne(zeilen: Abfahrt[]) {
  return [...zeilen].sort((a, b) =>
    Number(a.verpasst > 0) - Number(b.verpasst > 0) || FOLGE[gruppe(a)] - FOLGE[gruppe(b)] || belegt(b) - belegt(a)
    || spaeter(a) - spaeter(b) || spaetestens(a) - spaetestens(b) || a.umsteigen - b.umsteigen || a.minute - b.minute);
}

export type Gruppenart = "immer" | "meist" | "oft";

/** Gruppe einer Zeile: "immer" (jeden Tag pünktlich), "meist" (an zwei von drei Tagen und mehr) oder "oft" (oft zu spät, ausgefallen oder Anschluss verpasst). */
export function gruppe(z: Abfahrt): Gruppenart {
  if (z.verpasst > 0 || z.meist == null) return "oft";
  if (z.anteil === 1) return "immer";
  return z.anteil >= 2 / 3 ? "meist" : "oft";
}

/** Farbe einer Gruppe, für Marke und Zahl. */
export const GRUPPEN_STUFE: Record<Gruppenart, Stufe> = { immer: "gut", meist: "zaeh", oft: "schlecht" };

/**
 * Die Zeilen in Gruppen, in Rangfolge: [{ art, titel, zeilen }]. Leere Gruppen fehlen.
 * „Verlässlich: an allen 3 Werktagen pünktlich“, „Meist pünktlich“, „Oft zu spät oder Anschluss verpasst“.
 */
export function gruppen(zeilen: Abfahrt[], tage: number, tagesart: Tagesart) {
  const [, viele] = wort(tagesart);
  const geordnet = ordne(zeilen);
  const aus: { art: Gruppenart; titel: string; zeilen: Abfahrt[] }[] = [];
  for (const art of ["immer", "meist", "oft"] as const) {
    const hier = geordnet.filter((z) => gruppe(z) === art);
    if (!hier.length) continue;
    let titel: string;
    if (art === "immer") titel = hier.every((z) => z.n === tage) ? `Verlässlich: an allen ${tage} ${viele} pünktlich` : "Verlässlich: jedes Mal pünktlich";
    else if (art === "meist") titel = "Meist pünktlich";
    else {
      const verpasst = hier.some((z) => z.verpasst > 0), rest = hier.filter((z) => !z.verpasst);
      const spaet = rest.length ? (rest.some((z) => z.ausfall) ? "Oft zu spät oder ausgefallen" : "Oft zu spät") : "";
      titel = verpasst && spaet ? spaet.replace(" oder", ",") + " oder Anschluss verpasst" : spaet || "Anschluss verpasst";
    }
    aus.push({ art, titel, zeilen: hier });
  }
  return aus;
}

// Mit welchem Artikel eine Linie im Satz steht: „mit dem RE5“, „mit der S11“, „mit der RB24“, „mit dem Bus 8“
function mitArtikel(linie: string) {
  const l = linie.trim();
  if (/^(S|U|RB|STR|Tram|M)\s?-?\d/i.test(l) || /^(S|U)-Bahn/i.test(l) || /^Straßenbahn/i.test(l)) return `der ${l}`;
  if (/^\d/.test(l)) return `der Linie ${l}`;
  return `dem ${l}`;
}
const mitLinien = (linie: string) => linie.split(" → ").map(mitArtikel).join(" und ");

/** Was die Sätze von der Antwort des Servers brauchen. */
export type Reiseantwort = Partial<Pick<Reisezeiten, "tage" | "tagesart">> & { von?: { name: string }; nach?: { name: string } };
export interface Reisekopf { art: "keine" | "wenige" | "beste"; teile: Stufenstueck[]; warum: string; beste: string[] }

/**
 * Was die Überschrift sagt: { art, teile: [[Text, Stufe oder ""]], warum (ein Satz oder ""), beste: [Schlüssel] }.
 * art: "keine" (keine Verbindung oder nie angekommen), "wenige" (zu wenige Tage für eine Empfehlung) oder "beste".
 * Nennt eine Abfahrt, oder zwei, wenn die zweite an genauso vielen Tagen pünktlich war.
 * f: die Frage ({ vonH, bisH }), antwort: die Antwort des Servers.
 */
export function kopf(zeilen: Abfahrt[], antwort: Reiseantwort, f: Pick<Reisefrage, "vonH" | "bisH">): Reisekopf {
  const [eins, viele] = wort(antwort.tagesart);
  const nach = antwort.nach?.name ?? "";
  const tage = antwort.tage?.length ?? 0;
  if (!zeilen.length || !zeilen.some((z) => z.meist != null)) {
    const satz = zeilen.length
      ? `Laut Plan gibt es Verbindungen, aber an keinem ${eins} kam eine davon in ${nach} an.`
      : `Zwischen ${f.vonH} und ${f.bisH} Uhr fährt an keinem ${eins} eine Verbindung von ${antwort.von?.name ?? ""} nach ${nach}.`;
    return { art: "keine", teile: [[satz, ""]], warum: "", beste: [] };
  }
  if (tage < WENIGE_TAGE) {
    const erst = tage === 1 ? `Bisher gibt es erst Daten von einem ${eins}.` : `Bisher gibt es erst Daten von ${tage} ${viele}.`;
    return { art: "wenige", teile: [[erst, ""]], warum: "", beste: [] };
  }
  const kandidaten = ordne(zeilen.filter((z) => z.meist != null));
  const genug = kandidaten.filter((z) => !selten(z, tage));
  const liste = genug.length ? genug : kandidaten;
  const erste = liste[0];
  const zweite = liste.slice(1).find((z) => z.anteil === erste.anteil && z.verpasst === erste.verpasst && z.puenktlich === erste.puenktlich);
  const beste = zweite ? [erste, zweite] : [erste];
  const teile: Stufenstueck[] = [["Am verlässlichsten fährst du um ", ""]];
  beste.forEach((z, i) => {
    if (i) teile.push([" oder um ", ""]);
    teile.push([z.ab, stufe(z.anteil * 100)], [` mit ${mitLinien(z.name)}`, ""]);
  });
  teile.push([".", ""]);
  return { art: "beste", teile, warum: warumSatz(beste, tage, antwort.tagesart, nach), beste: beste.map((z) => z.schluessel) };
}

// „Mit beiden kamst du an allen 3 Werktagen pünktlich und ohne Umstieg in Koblenz Hbf an.“
function warumSatz(beste: Abfahrt[], tage: number, tagesart: Tagesart | undefined, nach: string) {
  const [, viele, nominativ] = wort(tagesart);
  const { puenktlich: p, n } = beste[0];
  // Fehlen an manchen Tagen die Zeiten, stützt sich der Satz auf weniger Tage als der Hinweis darunter: er sagt es
  const alle = n === tage, mit = beste.some((b) => b.unbekannt) ? " mit gemeldeten Zeiten" : "";
  const wie = p === n && (alle || mit) ? `an allen ${n} ${viele}${mit}` : p === 0 ? `an keinem der ${n} ${nominativ}${mit}` : `an ${p} von ${n} ${viele}${mit}`;
  const direkt = beste.every((b) => !b.umsteigen);
  return `${beste.length === 2 ? "Mit beiden" : "Damit"} kamst du ${wie} pünktlich${direkt ? " und ohne Umstieg" : ""} in ${nach} an.`;
}

/**
 * Der Hinweis, dass es noch wenige Tage sind: „Grundlage sind bisher 3 Werktage (14. bis 16. Dezember). Mit mehr
 * Werktagen wird die Antwort sicherer.“ Ab GENUG_TAGE leer.
 */
export function wenigeTage(antwort: Reiseantwort) {
  const tage = antwort.tage ?? [];
  if (!tage.length || tage.length >= GENUG_TAGE) return "";
  const [eins, viele, nominativ] = wort(antwort.tagesart);
  const lang = (t: string, monat?: boolean) => (monat ? new Date(t + "T12:00:00Z").toLocaleDateString("de-DE", { day: "numeric", month: "long", timeZone: "UTC" }) : `${Number(t.slice(8))}.`);
  const zeitraum = tage.length === 1 ? lang(tage[0], true)
    : tage[0].slice(0, 7) === tage.at(-1)!.slice(0, 7) ? `${lang(tage[0])} bis ${lang(tage.at(-1)!, true)}` : `${lang(tage[0], true)} bis ${lang(tage.at(-1)!, true)}`;
  const erst = tage.length === 1 ? `Grundlage ist bisher ein ${eins} (${zeitraum}).` : `Grundlage sind bisher ${tage.length} ${nominativ} (${zeitraum}).`;
  return `${erst} Mit mehr ${viele} wird die Antwort sicherer.`;
}

type Zeilenstueck = [text: string, art: "fett" | "schlecht" | ""];

// „ Für 2 Werktage fehlen die Zeiten.“: ohne das passt „3 von 3 pünktlich“ nicht zu fünf Tagen Grundlage
function ohneZeiten(z: Abfahrt, tagesart: Tagesart) {
  const [eins, , nominativ] = wort(tagesart);
  return z.unbekannt ? ` Für ${z.unbekannt === 1 ? `einen ${eins}` : `${z.unbekannt} ${nominativ}`} fehlen die Zeiten.` : "";
}

/**
 * Der Satz einer Zeile zur Ankunft, in Teilen [[Text, "fett" | "schlecht" | ""]]:
 * „Meist 07:45 da statt 07:41, nie später als 07:46.“, „Meist wie geplant um 08:47 da, nie später als 08:49.“,
 * „Jeden Tag wie geplant um 08:47 da.“, „Meist 08:50 da statt 08:40, spätestens 09:11.“ (die späteste rot, wenn sie
 * zehn Minuten und mehr später war), dazu „, an einem Werktag gar nicht.“, wenn er an Tagen nicht ankam.
 */
export function zeileSatz(z: Abfahrt, tagesart: Tagesart): Zeilenstueck[] {
  const [eins, viele] = wort(tagesart);
  const ab = z.minute;
  if (z.meist == null) return [[`An keinem ${eins} angekommen.`, ""]];
  const planAn = uhr(ab + z.plan), meistAn = uhr(ab + z.meist), spaetAn = uhr(ab + z.laengste!);
  const teile: Zeilenstueck[] = [];
  const immer = z.laengste! <= z.plan;
  if (z.meist <= z.plan) {
    if (immer && !z.nie) return [[z.unbekannt ? "Immer wie geplant um " : `Jeden ${eins} wie geplant um `, ""], [planAn, "fett"], [` da.${ohneZeiten(z, tagesart)}`, ""]];
    teile.push(["Meist wie geplant um ", ""], [planAn, "fett"], [" da", ""]);
  } else {
    teile.push(["Meist ", ""], [meistAn, "fett"], [` da statt ${planAn}`, ""]);
  }
  if (!immer) {
    if (stufeVerspaetung(z.laengste! - z.plan) === "schlecht") teile.push([", spätestens ", ""], [spaetAn, "schlecht"]);
    else teile.push([`, nie später als ${spaetAn}`, ""]);
  }
  if (z.nie) teile.push([`, an ${z.nie === 1 ? `einem ${eins}` : `${z.nie} ${viele}`} gar nicht`, ""]);
  teile.push([`.${ohneZeiten(z, tagesart)}`, ""]);
  return teile;
}

/** Was rechts unter der Marke steht: { anzahl: „3 von 3 pünktlich“, spanne: „+4 min“, „wie geplant“, „+10 bis +31 min“ }. */
export function zeileZahlen(z: Abfahrt) {
  const anzahl = `${z.puenktlich} von ${z.n} pünktlich`;
  if (z.meist == null) return { anzahl, spanne: "nicht angekommen" };
  const meist = Math.max(0, z.meist - z.plan), spaet = Math.max(0, z.laengste! - z.plan);
  if (stufeVerspaetung(spaet) === "schlecht" && spaet > meist) return { anzahl, spanne: `+${meist} bis +${spaet} min` };
  return { anzahl, spanne: meist === 0 ? "wie geplant" : `+${meist} min` };
}

/** Die Umstiege einer Zeile: „1 Umstieg in Köln Messe/Deutz Bf“, „2 Umstiege in Hildesheim Hbf und Hannover Hbf“; ohne Umstieg leer. */
export function umstiegText(z: Pick<Abfahrt, "umstiege">) {
  const u = z.umstiege ?? [];
  if (!u.length) return "";
  const orte = u.length === 1 ? u[0] : `${u.slice(0, -1).join(", ")} und ${u.at(-1)}`;
  return `${u.length} ${u.length === 1 ? "Umstieg" : "Umstiege"} in ${orte}`;
}

/** Ob der Umstieg an allen Tagen klappte: „hat an allen 3 Werktagen geklappt“; leer ohne Umstieg oder wenn der Plan riss. */
export function umstiegKlappte(z: Abfahrt, tagesart: Tagesart) {
  if (!z.umstiege?.length || z.gerissen) return "";
  const [eins, viele] = wort(tagesart);
  return z.n === 1 ? `hat am einzigen ${eins} geklappt` : `hat an allen ${z.n} ${viele} geklappt`;
}

/** Der verpasste Anschluss als eigene Zeile: „Anschluss in Köln Messe/Deutz Bf an 2 von 3 Werktagen verpasst“. */
export function verpasstText(z: Abfahrt, tagesart: Tagesart) {
  if (!z.verpasst) return "";
  const [eins, viele] = wort(tagesart);
  const orte = [...new Set(z.tage.filter((t) => t.verpasst).map((t) => t.riss))];
  const wo = orte.length === 1 ? `in ${orte[0]} ` : "";
  return `Anschluss ${wo}an ${z.verpasst === 1 && z.n === 1 ? `dem einzigen ${eins}` : `${z.verpasst} von ${z.n} ${z.n === 1 ? eins : viele}`} verpasst`;
}

/** Ausfälle als eigene Zeile: „ICE 1123 fiel an 2 von 7 Tagen aus“; fielen verschiedene Züge der Reise aus, „Ein Zug …“. */
export function ausfallSatz(z: Abfahrt, tagesart: Tagesart) {
  if (!z.ausfall) return "";
  const [eins, viele] = wort(tagesart);
  const zuege = [...new Set(z.tage.filter((t) => t.ausfall && !t.unbekannt).map((t) => t.ausfall))];
  return `${zuege.length === 1 ? zuege[0] : "Ein Zug"} fiel an ${z.n === 1 ? `dem einzigen ${eins}` : `${z.ausfall} von ${z.n} ${viele}`} aus`;
}

/** Für Vorleser: die ganze Zeile in einem Satz, die Marke eingeschlossen. */
export function zeileVorlesen(z: Abfahrt, tagesart: Tagesart) {
  const { anzahl, spanne } = zeileZahlen(z);
  return [z.ab, z.name, umstiegText(z), zeileSatz(z, tagesart).map(([t]) => t).join(""), ausfallSatz(z, tagesart), verpasstText(z, tagesart), `${anzahl}, ${spanne}`].filter(Boolean).join(". ").replace(/\.\./g, ".");
}

/**
 * Die Tage einer Zeile für den Tagestreifen: { tag, name („Mo 14.12.“), kurz („Mo“), zeit (Ankunft), text, zustand,
 * titel, href }. Zustand wie auf der Tafel (stufeVerspaetung): pünktlich, etwas später, spät; dazu "ausfall", wenn ein Zug ausfiel,
 * "verpasst" für einen verpassten Anschluss und "ohne" für Tage ohne gemeldete Zeiten. fahrtHref(tag, ab): die Fahrt an diesem Tag im Einzelnen.
 */
export function streifen(z: { tage: Tagesfahrt[] }, fahrtHref?: (tag: string, ab: string) => string): Streifentag[] {
  return z.tage.map((t) => {
    const name = tagKurz(t.tag);
    const kurz = name.split(" ")[0];
    const an = t.ist == null ? null : uhr(minuten(t.ab) + t.ist);
    let zustand: Streifentag["zustand"], text: string, titel: string;
    if (t.unbekannt) {
      zustand = "ohne"; text = "ohne Zeiten"; titel = `${name}: keine Zeiten gemeldet`;
    } else if (t.ausfall) {
      zustand = "ausfall"; text = "fiel aus";
      titel = `${name}: ${t.ausfall} fiel aus, ${an == null ? "nicht angekommen" : t.mehr! <= 0 ? `mit einer anderen Verbindung pünktlich um ${an} da` : `erst ${an} da, ${t.mehr} ${t.mehr === 1 ? "Minute" : "Minuten"} später`}`;
    } else if (t.verpasst) {
      zustand = "verpasst"; text = "verpasst";
      titel = `${name}: Anschluss in ${t.riss} verpasst${an ? `, erst ${an} da, ${t.mehr} Minuten später` : ", nicht angekommen"}`;
    } else if (an == null) {
      zustand = "schlecht"; text = "nicht da"; titel = `${name}: nicht angekommen`;
    } else {
      zustand = stufeVerspaetung(Math.max(0, t.mehr!));
      text = t.mehr! <= 0 ? "pünktlich" : `+${t.mehr} min`;
      titel = `${name}: ${an} da, ${t.mehr! <= 0 ? "pünktlich" : `${t.mehr} ${t.mehr === 1 ? "Minute" : "Minuten"} später`}${t.riss ? ", mit einer anderen Verbindung" : ""}`;
    }
    return { tag: t.tag, name, kurz, zeit: an ?? "–", text, zustand, titel, href: fahrtHref?.(t.tag, t.ab) };
  });
}
