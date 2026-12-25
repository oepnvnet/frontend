// Lage: wie es zu einem Zeitpunkt im Netz aussah (GET /karte/lage) und warum es an dem Tag hakte (POST /muster/ursachen).

import { prozent } from "@oepnvnet/style";
import { einer, pfad, type Frage } from "../../lib/weg.svelte.ts";
import { gegenPlan, tag, zahl, zuWenig } from "../../lib/zeit.ts";
import type { Entstehung, Erkundet, Lage, Ursachen } from "../../lib/antworten.ts";
import type { Stueck, Zeile } from "../../lib/typen.ts";

/** Ohne Zeit in der Adresse: heute jetzt, an anderen Tagen 8 Uhr. Schritte von 5 Minuten. */
export const VORGABE_STUNDE = 8;

const zwei = (n: number) => String(n).padStart(2, "0");
const ZEIT = /^([01]\d|2[0-3]):([0-5]\d)$/;

/** Die späteste Minute, zu der die Lage etwas sagt: heute jetzt, auf 5 Minuten abgerundet, sonst das Ende des Tages. */
export function letzteMinute(t: string, jetzt = new Date()) {
  if (t !== tag(0, jetzt)) return 1435;
  const [h, min] = new Intl.DateTimeFormat("de-DE", { timeZone: "Europe/Berlin", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
    .format(jetzt).split(":").map(Number);
  return h * 60 + Math.floor(min / 5) * 5;
}

/** Die Minute des Tages aus „08:30“, heute höchstens jetzt; ohne gültige Zeit die Vorgabe. */
export function minuteAus(zeit: Frage[string], t: string, jetzt = new Date()) {
  const m = ZEIT.exec((zeit ?? "") as string), letzte = letzteMinute(t, jetzt);
  if (m) return Math.min(letzte, Number(m[1]) * 60 + Math.floor(Number(m[2]) / 5) * 5);
  return t === tag(0, jetzt) ? letzte : VORGABE_STUNDE * 60;
}

/**
 * Die Mitte des Fensters, nach dem gefragt wird. /karte/lage zählt halb davor und halb danach; heute rückt das Fenster so
 * weit zurück, dass es nicht über jetzt hinausreicht.
 */
export const fensterMitte = (minute: number, t: string, fensterMin: number, jetzt = new Date()) =>
  (t === tag(0, jetzt) ? Math.max(0, Math.min(minute, letzteMinute(t, jetzt) - Math.round(fensterMin / 2))) : minute);

/** Welche Verkehrsmittel die Seite zeigt. wert: verkehr= in der Adresse und beim Server, was und keiner: im Satz, stufen: beim Verlauf. */
export const VERKEHR = [
  { wert: "zug,sbahn", name: "Züge", was: "Züge und S-Bahnen", keiner: "kein Zug und keine S-Bahn", stufen: ["Zug", "S-Bahn"], gruende: true },
  { wert: "stadtbahn", name: "Tram & U", was: "Trams und U-Bahnen", keiner: "keine Tram und keine U-Bahn", stufen: ["U-Bahn, Tram"], gruende: false },
  { wert: "bus", name: "Bus", was: "Busse", keiner: "kein Bus", stufen: ["Bus"], gruende: false },
];
export type Verkehr = (typeof VERKEHR)[number];

/** Die Wahl aus der Adresse; ohne sie, und für alte Verweise mit mehreren, die Züge und S-Bahnen. */
export const verkehrAus = (w: Frage[string]): Verkehr => VERKEHR.find((v) => v.wert === einer(w)) ?? VERKEHR[0];

/** „08:30“ aus der Minute des Tages. */
export const uhrzeit = (minute: number) => `${zwei(Math.floor(minute / 60))}:${zwei(minute % 60)}`;

/** Der Zeitpunkt für den Server in Ortszeit mit Versatz, etwa 2026-12-16T08:30:00+01:00. */
export function zeitpunkt(t: string, minute: number) {
  // Versatz von Europe/Berlin an diesem Tag zu dieser Zeit: Mittag genügt nicht an den Tagen der Umstellung
  const probe = new Date(`${t}T${uhrzeit(minute)}:00Z`);
  const ort = new Date(probe.toLocaleString("en-US", { timeZone: "Europe/Berlin" }));
  const utc = new Date(probe.toLocaleString("en-US", { timeZone: "UTC" }));
  const v = Math.round((ort.getTime() - utc.getTime()) / 60000);
  return `${t}T${uhrzeit(minute)}:00${v >= 0 ? "+" : "-"}${zwei(Math.floor(Math.abs(v) / 60))}:${zwei(Math.abs(v) % 60)}`;
}

/** Die Adresse von /karte/lage für ganz Deutschland. */
export const lageAdresse = (t: string, minute: number, wissen: "ist" | "stand", verkehr = VERKEHR[0]) =>
  `/karte/lage?${new URLSearchParams({ zeit: zeitpunkt(t, minute), wissen, verkehr: verkehr.wert, zoom: "5" })}` as const;

/** So antworten Server vor 0.3.24: jeder Halt mit Ankünften (n), Ausfällen (a), davon mit Echtzeit (e) und Mittel (m). */
interface Halteliste { halte?: { features?: { properties?: { n?: number; a?: number; e?: number; m?: number | null } }[] } }

/**
 * Was die Halte zum Zeitpunkt sagen: { ankuenfte, ausfaelle, mittel, halte }. mittel: Verspätung im Schnitt über die
 * Ankünfte mit Echtzeit; null ohne Echtzeit. Der Server nennt die Summe in `summe` (seit 0.3.24, ohne Rahmen nur sie);
 * ältere Server schicken nur die Halte, dann zählt die Seite sie zusammen, gewogen mit den Ankünften.
 */
export function zusammen(antwort: Partial<Lage> & Halteliste | null | undefined) {
  const s = antwort?.summe;
  if (s && typeof s === "object") {
    return { ankuenfte: s.ankuenfte ?? 0, ausfaelle: s.ausfaelle ?? 0, mittel: s.mittel_min ?? null, halte: s.halte ?? antwort!.halte_gesamt ?? 0 };
  }
  let ankuenfte = 0, ausfaelle = 0, summe = 0, gewicht = 0;
  for (const f of antwort?.halte?.features ?? []) {
    const p = f.properties ?? {};
    ankuenfte += p.n ?? 0;
    ausfaelle += p.a ?? 0;
    if (p.e! > 0 && p.m != null && p.n! > 0) { summe += p.m * p.n!; gewicht += p.n!; }
  }
  return { ankuenfte, ausfaelle, mittel: gewicht ? summe / gewicht : null, halte: antwort?.halte_gesamt ?? 0 };
}

/** Das Zeitfenster um eine Minute: fensterMin (aus /karte/konfig) insgesamt, halb davor, halb danach. */
export function fensterText(minute: number, fensterMin: number) {
  const halb = Math.round(fensterMin / 2);
  const kurz = (m: number) => { const t = ((m % 1440) + 1440) % 1440; return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`; };
  return `Zwischen ${kurz(minute - halb)} und ${kurz(minute + halb)} Uhr`;
}

/** Die längsten Sätze, die lageSatz() üblicherweise liefert: für ihren Platz auf der Seite. */
export const LAENGSTE = {
  kopf: "Um 17:00 Uhr kamen Trams und U-Bahnen im Schnitt 12,5 Minuten später als geplant.",
  satz: "Zwischen 16:45 und 17:15 Uhr hielten sie zusammen 123.456-mal, dazu fielen 1.234 Halte aus.",
};

/**
 * Was zum Zeitpunkt los war: { kopf, satz } in Stücken [Text, fett]. kopf: die Verspätung im Schnitt um diese Uhrzeit,
 * satz: wie oft sie hielten und wie viele Halte ausfielen, im Fenster drumherum. Gezählt sind Halte, nicht Züge: ein Zug
 * hält in einer halben Stunde mehrmals. null ohne Ankünfte. minute: die gewählte Uhrzeit, mitte: die Mitte des Fensters.
 */
export function lageSatz(z: { ankuenfte: number; ausfaelle: number; mittel: number | null }, minute: number, fensterMin = 30, { mitte = minute, was = VERKEHR[0].was } = {}): { kopf: Stueck[]; satz: Stueck[] } | null {
  if (!z.ankuenfte) return null;
  const um = `Um ${uhrzeit(minute)} Uhr`;
  const kopf: Stueck[] = z.mittel == null
    ? [[`${um} wurden für ${was} keine tatsächlichen Zeiten gemeldet.`]]
    : [[`${um} kamen ${was} im Schnitt `], [gegenPlan(z.mittel)[0], true], [` ${gegenPlan(z.mittel)[1]}.`]];
  const satz: Stueck[] = [[`${fensterText(mitte, fensterMin)} hielten sie zusammen `], [`${zahl(z.ankuenfte)}-mal`, true]];
  if (z.ausfaelle) satz.push([z.ausfaelle === 1 ? ", dazu fiel " : ", dazu fielen "], [zahl(z.ausfaelle), true], [z.ausfaelle === 1 ? " Halt aus" : " Halte aus"]);
  satz.push(["."]);
  return { kopf, satz };
}

/** Die Frage nach dem Tag Stunde für Stunde, für dieselben Verkehrsmittel wie die Lage. */
export const tagFrage = (t: string, verkehr = VERKEHR[0]) => ({
  kennzahl: "puenktlichkeit", toleranz_min: 5, von: t, bis: t, verlauf: true, kacheln: ["puenktlichkeit"], listen: [],
  filter: verkehrFilter(verkehr),
});

/** Die Bedingung für die gewählten Verkehrsmittel. */
export const verkehrFilter = (verkehr: Verkehr) => [{ dimension: "verkehrsmittel", operator: "ist", werte: verkehr.stufen }];

/** Die Stunden des Tags für den Verlauf: [{ zeit: "2026-12-16 08", wert, wenig }], alle 24, ohne Daten mit wert null. */
export function stundenDesTags(d: Erkundet | null | undefined, t: string) {
  const je = new Map((d?.verlauf ?? []).map((v) => [String(v.wert).slice(0, 13), v]));
  const meiste = Math.max(0, ...[...je.values()].map((v) => v.mit_echtzeit));
  return Array.from({ length: 24 }, (_, h) => {
    const zeit = `${t} ${String(h).padStart(2, "0")}`;
    const v = je.get(zeit);
    return { zeit, wert: v && v.mit_echtzeit > 0 ? v.kennzahl : null, wenig: !!v && v.mit_echtzeit > 0 && zuWenig(v.mit_echtzeit, meiste) };
  });
}

/** Die Gründe des Tages für die Balkenliste, der häufigste zuerst: [{ name, wert, text }]. */
export const ursachenZeilen = (u: Ursachen | null | undefined, anzahl = 6): Zeile[] =>
  [...(u?.gruppen ?? [])].sort((a, b) => b.anteil - a.anteil).slice(0, anzahl).map((g) => ({ name: g.name, wert: g.anteil, text: prozent(g.anteil) }));

/** Die Abschnitte, auf denen am meisten Verspätung dazukam: [{ name: "A → B", wert, text, href }], href: der Halt danach. */
export const entstehungZeilen = (e: Entstehung[] | null | undefined, anzahl = 8): Zeile[] =>
  (Array.isArray(e) ? e : []).slice(0, anzahl).map((x) => ({
    name: `${x.von} → ${x.nach}`, wert: x.minuten, text: `${zahl(x.minuten)} min`, href: pfad("ort", x.nach),
  }));

/** Der Satz zu den Ursachen des Tages: der häufigste Grund und sein Anteil. tagImSatz: „Gestern“, „Am 3. Dezember“. */
export function ursachenSatz(u: Ursachen | null | undefined, tagImSatz: string) {
  const g = [...(u?.gruppen ?? [])].sort((a, b) => b.anteil - a.anteil);
  if (!g.length || !u!.nennungen) return "";
  const zweiter = g[1] ? ` Danach: ${g[1].name.charAt(0).toLowerCase() + g[1].name.slice(1)} (${prozent(g[1].anteil, 0)}).` : "";
  return `${tagImSatz} ${g[0].satz} (${prozent(g[0].anteil, 0)} der Begründungen der DB).${zweiter}`;
}
