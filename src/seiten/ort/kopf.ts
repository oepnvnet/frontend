// Der Kopf der Ortsseite: Satz über den Tag, die 24 Stunden und welche Stunden die Tafel zuerst zeigt.
// Grundlage ist die Antwort von POST /erkunden/abfrage mit dem Ort als Filter.

import { stufeVonZehn } from "@oepnvnet/style";
import { ausschnitt, gegenPlan, tagImSatz, vonZehn, zahl, zehntel, zuWenig } from "../../lib/zeit.ts";
import type { Eintrag, Erkundet } from "../../lib/antworten.ts";
import type { Kopfsatz, Stueck } from "../../lib/typen.ts";
import type { Frage } from "../../lib/weg.svelte.ts";

/** Gattungen, die auf Gleisen der Bahn fahren: nur dann gibt es Bahnsteige, Aufzüge zum Gleis und Anschlüsse. */
const BAHN = new Set(["ICE", "IC", "EC", "Railjet", "Nachtzug", "FlixTrain", "Fernzug sonstige", "S-Bahn", "RE", "RB", "Regionalzug sonstige"]);

/** So viele Bahnhöfe einer Stadt stehen zur Wahl für die Tafel, die mit den meisten Halten zuerst. */
export const BAHNHOEFE = 20;

/**
 * Die Frage an /erkunden/abfrage für einen Ort an einem Tag oder, mit `fenster`, in den letzten 24 Stunden.
 * art "bahnhof" fragt eine Station, "gemeinde" eine Stadt oder Gemeinde; dann kommen ihre Bahnhöfe mit, damit die
 * Tafel einen davon zeigen kann.
 */
export function ortsfrage(ort: string, tag: string, art: "bahnhof" | "gemeinde" = "bahnhof", fenster = false) {
  const listen = [{ dimension: "gattung", anzahl: 20, reihenfolge: "meiste" }];
  if (art === "gemeinde") listen.push({ dimension: "bahnhof", anzahl: BAHNHOEFE, reihenfolge: "meiste" });
  return {
    kennzahl: "puenktlichkeit", ...ausschnitt(tag, fenster), verlauf: true,
    filter: [{ dimension: art, operator: "ist", werte: [ort] }],
    kacheln: ["puenktlichkeit", "ausfall", "mittel"],
    listen,
  };
}

/** Die Bahnhöfe einer Stadt aus der Antwort, die mit den meisten Halten zuerst. */
export const bahnhoefe = (d: Erkundet | null | undefined) =>
  (d?.listen?.find((l) => l.dimension === "bahnhof")?.eintraege ?? []).filter((e) => e.halte > 0).sort((a, b) => b.halte - a.halte).map((e) => e.wert);

const HAUPT = /(^|\s)(Hbf|Hauptbahnhof)(\s|$)/;

/**
 * Welcher Bahnhof der Stadt auf der Tafel steht: der aus der Adresse, wenn es ihn gibt, sonst der Hauptbahnhof,
 * sonst der größte. Der größte ist in großen Städten oft ein Knoten der Straßenbahn ohne Züge.
 */
export const tafelHalt = (liste: string[], gewuenscht?: Frage[string]) =>
  liste.includes(gewuenscht as string) ? gewuenscht as string : liste.find((b) => HAUPT.test(b)) ?? liste[0] ?? "";

const kachel = (d: Erkundet | null | undefined, k: string) => d?.kacheln?.find((x) => x.kennzahl === k)?.wert ?? null;

/** Der Tag im Satz, klein geschrieben, wie er mitten im Satz steht: „gestern“, „am 3. Dezember“. */
export const tagMitten = (tag: string, jetzt?: Date) => {
  const t = tagImSatz(tag, jetzt);
  return t.charAt(0).toLowerCase() + t.slice(1);
};

/** Die längsten Fassungen der Überschrift und des Satzes darunter, die kopf() liefert: für ihren Platz auf der Seite. */
export const laengsterKopf = (ort: string) => `In ${ort} waren Bus und Bahn in den letzten 24 Stunden bei fast allen Halten pünktlich.`;
export const LAENGSTER_SATZ = "Im Schnitt kamen sie 12,5 Minuten später als geplant. 12,5 von 100 Halten fielen aus.";

/** bahn, strasse: ob am Ort Züge und ob Busse oder Straßenbahnen halten. */
interface Ortskopf extends Kopfsatz { leer: false; von: number; satz: Stueck[]; grundlage: string; bahn: boolean; strasse: boolean }

/**
 * Liest die Antwort: ob es Daten gibt, die Überschrift in drei Teilen (die Zahl wird farbig gesetzt),
 * ein Satz zur Echtzeit und ob am Ort Züge halten.
 */
export function kopf(d: Erkundet | null | undefined, ort: string, tag: string, jetzt = new Date(), { fenster = false } = {}): { leer: true } | Ortskopf {
  const anteil = kachel(d, "puenktlichkeit");
  if (!d || !d.halte || anteil == null) return { leer: true };
  const n = vonZehn(anteil);
  const ausfall = kachel(d, "ausfall");
  const mittel = kachel(d, "mittel");
  // Der Satz unter der Überschrift in Alltagssprache, in Stücken [Text, fett]; worauf sich die Zahl stützt, sagt grundlage
  const satz: Stueck[] = [];
  if (mittel != null) satz.push(["Im Schnitt kamen sie "], [gegenPlan(mittel)[0], true], [` ${gegenPlan(mittel)[1]}.`]);
  if (ausfall! >= 0.5) satz.push([satz.length ? " " : ""], [`${zahl(ausfall, 1)} von 100`, true], [" Halten fielen aus."]);
  const grundlage = "Gezählt sind nur Halte, für die die tatsächliche Zeit gemeldet wurde.";
  const gattungen = d.listen?.find((l) => l.dimension === "gattung")?.eintraege ?? [];
  return {
    leer: false,
    vorne: `In ${ort} waren Bus und Bahn ${fenster ? "in den letzten 24 Stunden" : tagMitten(tag, jetzt)} bei `,
    zahl: zehntel(anteil),
    hinten: " Halten pünktlich.",
    von: n,
    stufe: stufeVonZehn(n),
    satz,
    grundlage,
    bahn: gattungen.some((g) => BAHN.has(g.wert) && g.halte > 0),
    strasse: gattungen.some((g) => !BAHN.has(g.wert) && g.halte > 0),
  };
}

/** Eine Säule des Tagesverlaufs. leer: keine Halte mit Echtzeit; wenig: zu wenige für eine Aussage (zuWenig). */
export interface Stunde { tag: string; stunde: number; anteil: number; halte: number; leer: boolean; wenig: boolean }

/** So viele Stunden nach jetzt zeigt die Tafel heute, dazu die laufende. */
export const VORAUS = 2;

const ORTSSTUNDE = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23" });

/** Die 24 Stunden, aus denen die Tafel heute wählt, in Ortszeit bis VORAUS Stunden nach jetzt. Sie folgen der Uhr, nicht den Daten. */
export const tafelstunden = (jetzt = new Date()) => Array.from({ length: 24 }, (_, i) => {
  const t = ORTSSTUNDE.format(new Date(jetzt.getTime() + (i - 23 + VORAUS) * 3600e3));
  return { tag: t.slice(0, 10), stunde: Number(t.slice(11, 13)) };
});

/**
 * Die 24 Stunden für den Tagesverlauf, je { tag, stunde, anteil, halte, leer, wenig }: anteil in Prozent. An einem
 * Kalendertag `tag` stehen sie von 0 bis 23 Uhr, mit `reihe` (tafelstunden) in deren Folge, sonst wie im Verlauf (die
 * letzten 24 Stunden). Stunden ohne Halte mit Echtzeit sind `leer`, auch die, die der Server noch nicht ausgewertet hat.
 */
export function stunden(verlauf: Eintrag[] = [], tag: string | null = null, reihe?: { tag: string; stunde: number }[]): Stunde[] {
  const zeilen = verlauf.map((v) => ({ v, tag: v.wert.slice(0, 10), stunde: Number(v.wert.slice(11, 13)) }));
  const folge = reihe ?? (tag ? Array.from({ length: 24 }, (_, stunde) => ({ tag, stunde })) : null);
  const liste: { tag: string; stunde: number; v?: Eintrag }[] = folge
    ? folge.map((f) => ({ ...f, v: zeilen.find((z) => z.tag === f.tag && z.stunde === f.stunde)?.v }))
    : zeilen.sort((a, b) => a.v.wert.localeCompare(b.v.wert)).slice(-24);
  const da = (v: Eintrag | undefined): v is Eintrag & { kennzahl: number } => !!v && v.kennzahl != null && v.mit_echtzeit > 0;
  const meiste = Math.max(1, ...liste.map(({ v }) => (da(v) ? v.mit_echtzeit : 0)));
  return liste.map(({ tag: t, stunde, v }) => (da(v)
    ? { tag: t, stunde, anteil: v.kennzahl, halte: v.halte, leer: false, wenig: zuWenig(v.mit_echtzeit, meiste) }
    : { tag: t, stunde, anteil: 0, halte: 0, leer: true, wenig: false }));
}

/** Die Säulen für Tagesverlauf aus @oepnvnet/style: null ohne Daten. */
export const saeulen = (werte: Stunde[]) => werte.map((w) => (w.leer ? null : { anteil: w.anteil, wenig: w.wenig }));

/**
 * Mit welcher Säule die Tafel beginnt (sie zeigt drei), als Stelle in `werte`: die Stunde aus der Adresse. Sonst heute
 * die laufende Stunde, an anderen Tagen die drei zähesten Stunden mit nennenswertem Verkehr.
 */
export function ersteStunde(frage: Frage | null | undefined, werte: Pick<Stunde, "stunde" | "anteil" | "halte" | "leer">[], { heute = false, stundeJetzt = 12 } = {}) {
  const letzte = Math.max(0, werte.length - 3);
  const ab = (stunde: number) => { const i = werte.findLastIndex((w) => w.stunde === stunde); return i < 0 ? null : Math.min(i, letzte); };
  const s = frage?.stunde;
  const gewaehlt = typeof s === "string" && /^\d{1,2}$/.test(s) ? ab(Number(s)) : null;
  if (gewaehlt != null) return gewaehlt;
  if (heute) return ab(stundeJetzt) ?? letzte;
  const meiste = Math.max(0, ...werte.map((w) => w.halte));
  const genug = (h: number) => !werte[h].leer && werte[h].halte >= meiste / 4;
  let beste: { h: number; mittel: number } | null = null;
  for (let h = 0; h <= letzte && werte.length >= 3; h++) {
    if (![h, h + 1, h + 2].every(genug)) continue;
    const drei = [h, h + 1, h + 2].map((i) => werte[i]);
    const mittel = drei.reduce((s, w) => s + w.anteil * w.halte, 0) / drei.reduce((s, w) => s + w.halte, 0);
    if (beste == null || mittel < beste.mittel) beste = { h, mittel };
  }
  return beste?.h ?? Math.min(7, letzte);
}

/** Die Stunde des Tages jetzt in Deutschland. */
export const stundeInDeutschland = (jetzt = new Date()) =>
  Number(new Intl.DateTimeFormat("de-DE", { timeZone: "Europe/Berlin", hour: "numeric", hourCycle: "h23" })
    .formatToParts(jetzt).find((t) => t.type === "hour")!.value);
