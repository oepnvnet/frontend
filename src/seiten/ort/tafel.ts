// Die Tafel der Ortsseite: was in einer Stunde abfuhr oder ankam, aus GET /karte/tafel.
// Der Server liefert ab einem Zeitpunkt eine Seite mit SEITE Zeilen, nach Plan geordnet. Vorn stehen verspätete Fahrten von
// vorher, die noch nicht weg sind; an einem großen Bahnhof füllen sie eine ganze Seite. Die Seite fragt deshalb in
// Strömen: zuerst alle Verkehrsmittel zusammen, und wo eine volle Seite keine Minute weiterführt, jede Klasse für sich.

import { zugTitel } from "../../lib/zuege.ts";
import type { Tafel, Tafelzeile } from "../../lib/antworten.ts";

/** So viele Fahrten zeigt eine Stunde, bis jemand alle sehen will. */
export const ZUERST = 8;

/** So viele Zeilen hat eine volle Seite des Servers (auskunft.tafel_zeilen). Eine kürzere ist die letzte. */
export const SEITE = 20;

/** Die Verkehrsklassen des Servers, einzeln fragbar. */
const KLASSEN = ["zug", "sbahn", "stadtbahn", "bus", "faehre", "sonst"];

export type Verkehrswahl = "alle" | "zuege" | "strasse";
/** Was die Tafel zeigt: Abfahrt oder Ankunft an einem Halt. */
export interface Tafelwahl { ort: string; art: "ab" | "an"; verkehr: Verkehrswahl }

/** Verkehrsklassen des Servers je Wahl auf der Seite. */
export const VERKEHR: Record<Verkehrswahl, string> = { alle: "", zuege: "zug,sbahn", strasse: "stadtbahn,bus,faehre,sonst" };

const zwei = (n: number) => String(n).padStart(2, "0");

/** Die Adresse einer Seite der Tafel ab `zeit` („2026-12-16 17:00“). klassen: nur diese, sonst die der Wahl. */
export function tafelAdresse({ ort, art, verkehr }: Tafelwahl, zeit: string, klassen = VERKEHR[verkehr]) {
  const q = new URLSearchParams({ bahnhof: ort, art, zeit });
  if (klassen) q.set("verkehr", klassen);
  return `/karte/tafel?${q}` as const;
}

/** „10 A-B“ wird „10“: die Abschnitte passen nicht in die Zeile. */
export const gleisNummer = (g: string | null | undefined) => String(g ?? "").trim().split(/\s+/)[0] ?? "";

const schluessel = (z: Tafelzeile) => `${z.soll}|${z.linie}|${z.nummer ?? ""}|${z.richtung}`;
// soll kommt in Ortszeit: „2026-12-16T17:04:00+01:00“
const minuteVon = (z: Tafelzeile) => z.soll.slice(0, 16).replace("T", " ");

/** Die nächste Minute: „2026-12-16 17:59“ → „2026-12-16 18:00“. Ein Zeitpunkt der Uhr, darum ohne Zeitzone gerechnet. */
const minuteDanach = (m: string) => new Date(Date.parse(m.replace(" ", "T") + ":00Z") + 60_000).toISOString().slice(0, 16).replace("T", " ");

/** Was noch zu fragen ist: diese Klassen ("" für alle) ab dieser Minute. */
export interface Strom { klassen: string; ab: string }
/** Was von einem Zeitraum geladen ist: die Fahrten, nach Plan geordnet, und was noch aussteht. */
export interface Stundenstand { zeilen: Tafelzeile[]; stroeme: Strom[] }
type Seite = Pick<Tafel, "zeilen">;

/** Ob nichts mehr aussteht. */
export const fertig = (s: Pick<Stundenstand, "stroeme">) => !s.stroeme.length;

/** Wie es nach einer Seite weitergeht; bis: die Minute, vor der der Zeitraum endet. */
function weiter(strom: Strom, seite: Seite, bis: string): Strom[] {
  const letzte = seite.zeilen?.at(-1);
  if (!letzte || minuteVon(letzte) >= bis || seite.zeilen.length < SEITE) return [];
  if (minuteVon(letzte) > strom.ab) return [{ ...strom, ab: minuteVon(letzte) }];
  // Eine volle Seite, die nicht über ihre erste Minute hinauskommt: lauter Verspätete oder sehr viel in einer Minute
  const einzeln = strom.klassen ? strom.klassen.split(",") : KLASSEN;
  if (einzeln.length > 1) return einzeln.map((klassen) => ({ klassen, ab: strom.ab }));
  const ab = minuteDanach(strom.ab);
  return ab < bis ? [{ ...strom, ab }] : [];
}

/** Die erste Minute einer Stunde. */
export const ersteZeit = (tag: string, stunde: number) => `${tag} ${zwei(stunde)}:00`;

/**
 * Lädt die Fahrten von `von` bis vor `bis` (Minuten in Ortszeit), so weit, bis genug(zeilen, sicher) wahr ist: zeilen sind
 * die, vor denen keine mehr fehlen kann, sicher die Minute, bis zu der das gilt. hole(adresse) liefert eine Seite.
 * stand: was aus einem früheren Aufruf schon da ist.
 * Grenze: füllen Verspätete einer einzigen Klasse eine Seite, fehlen deren pünktliche Fahrten dieser Minuten; der Server
 * kennt keine zweite Seite zur selben Minute. Gemessen waren es an den größten Bahnhöfen höchstens 19.
 */
export async function ladeZeitraum(hole: (adresse: ReturnType<typeof tafelAdresse>) => Promise<Seite>, wahl: Tafelwahl, von: string, bis: string,
  genug: (zeilen: Tafelzeile[], sicher: string) => boolean, stand: Stundenstand = { zeilen: [], stroeme: [{ klassen: VERKEHR[wahl.verkehr], ab: von }] }): Promise<Stundenstand> {
  const bekannt = new Map(stand.zeilen.map((z) => [schluessel(z), z]));
  let stroeme = stand.stroeme;
  const geordnet = () => [...bekannt.values()].sort((a, b) => a.soll.localeCompare(b.soll));
  while (stroeme.length) {
    const sicher = stroeme.reduce((m, s) => (s.ab < m ? s.ab : m), bis);
    if (genug(geordnet().filter((z) => minuteVon(z) < sicher), sicher)) break;
    // Die Ströme laufen nebeneinander, jeder von Seite zu Seite
    stroeme = (await Promise.all(stroeme.map(async (s) => {
      const seite = await hole(tafelAdresse(wahl, s.ab, s.klassen));
      for (const z of seite.zeilen ?? []) if (minuteVon(z) >= von && minuteVon(z) < bis && !bekannt.has(schluessel(z))) bekannt.set(schluessel(z), z);
      return weiter(s, seite, bis);
    }))).flat();
  }
  return { zeilen: geordnet(), stroeme };
}

/** Lädt eine Stunde: so viel, wie sie zuerst zeigt, mit `alle` ganz. */
export const ladeStunde = (hole: Parameters<typeof ladeZeitraum>[0], wahl: Tafelwahl, tag: string, stunde: number, { alle = false, stand }: { alle?: boolean; stand?: Stundenstand } = {}) =>
  ladeZeitraum(hole, wahl, ersteZeit(tag, stunde), minuteDanach(`${tag} ${zwei(stunde)}:59`), (zeilen) => !alle && zeilen.length >= ZUERST, stand);

/**
 * Was bei einem Ausfall dasteht, sonst "": „fällt aus“ für die ganze Fahrt, „hält hier nicht“, wenn sie nur diesen Halt
 * auslässt; nach der Zeit laut Plan „fiel aus“ und „hielt hier nicht“.
 */
export function ausfallText(z: Pick<Tafelzeile, "status" | "soll">, jetzt = new Date()) {
  const vorbei = Date.parse(z.soll) < jetzt.getTime();
  if (z.status === "ausgefallen") return vorbei ? "fiel aus" : "fällt aus";
  if (z.status === "halt_entfaellt") return vorbei ? "hielt hier nicht" : "hält hier nicht";
  return "";
}

/** Der Name des Zugs und sein Ziel, wie sie an der Anzeige stehen; ältere Server schicken nur Linie und Nummer. */
export const zugAnDerTafel = (z: Pick<Tafelzeile, "zug" | "linie" | "nummer">) => z.zug || zugTitel(z.linie, z.nummer);
export const zielAnDerTafel = (z: Pick<Tafelzeile, "ziel_name" | "richtung">) => z.ziel_name || z.richtung;

/**
 * Eine Zeile des Servers als Fahrt für die Tafel. Ohne Meldung zu dieser Fahrt ist `verspaetung` null;
 * dann sagt Fahrt „ohne Echtzeit“.
 */
export function fahrt(z: Tafelzeile, jetzt = new Date()) {
  const ausfall = ausfallText(z, jetzt);
  const gleis = gleisNummer(z.gleis);
  const neu = gleisNummer(z.gleis_ist);
  const neuesGleis = neu && neu !== gleis ? neu : "";
  const echtzeit = !!ausfall || z.verspaetung_min != null;
  return {
    zeit: z.soll.slice(11, 16),
    minute: z.soll.slice(14, 16),
    linie: zugAnDerTafel(z),
    ziel: zielAnDerTafel(z),
    gleis,
    neuesGleis,
    verspaetung: !echtzeit ? null : ausfall ? 0 : Math.max(0, Math.round(z.verspaetung_min!)),
    ausfall,
  };
}

/** Ob eine Stunde mehr hat, als sie zuerst zeigt. */
export const hatMehr = (s: Stundenstand) => s.zeilen.length > ZUERST || !fertig(s);

/** Der Text des Knopfs unter einer Stunde. */
export function mehrText(s: Stundenstand, stunde: number, art: "ab" | "an", offen: boolean | undefined) {
  if (offen) return "Weniger zeigen";
  const was = art === "an" ? "Ankünfte" : "Abfahrten";
  return fertig(s) ? `Alle ${s.zeilen.length} ${was} um ${stunde} Uhr` : `Alle ${was} um ${stunde} Uhr`;
}

/** Der Name des Zugs wie beim Server (Dimension zugnummer): Linie und Nummer der Fahrt, etwa „S19 32005“; "" ohne Nummer. */
export const zugName = (z: Pick<Tafelzeile, "linie" | "nummer"> | null | undefined) => (z?.linie && z?.nummer ? `${z.linie} ${z.nummer}` : "");

/** Ab so vielen Fahrten bekommt eine offene Stunde ein Feld, das sie nach Linie oder Ziel durchsucht. */
export const FELD_AB = 30;

const schlicht = (t: string) => t.toLowerCase().replace(/ß/g, "ss").normalize("NFD").replace(/[\u0300-\u036f]/g, "");

/** Die Fahrten, deren Linie, Zug, Ziel oder nächste Halte alle Wörter von text enthalten; ohne Text alle. */
export function siebe(zeilen: Tafelzeile[], text: string) {
  const worte = schlicht(text).split(/\s+/).filter(Boolean);
  if (!worte.length) return zeilen;
  return zeilen.filter((z) => {
    const teile = schlicht([z.linie, zugAnDerTafel(z), z.richtung, zielAnDerTafel(z), ...(z.ueber ?? [])].join(" ")).split(/[\s,/()-]+/);
    return worte.every((w) => teile.some((t) => t.startsWith(w)));
  });
}
