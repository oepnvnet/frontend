// Die Tafel der Ortsseite: was in einer Stunde abfuhr oder ankam, aus GET /karte/tafel.
// Der Server liefert ab einem Zeitpunkt eine Seite mit wenigen Zeilen (auskunft.tafel_zeilen). Eine Stunde an einem
// großen Bahnhof braucht mehrere Seiten; die nächste beginnt bei der Minute der letzten Zeile.

import { zugTitel } from "../../lib/zuege.ts";
import type { Tafel, Tafelzeile } from "../../lib/antworten.ts";

/** So viele Fahrten zeigt eine Stunde, bis jemand alle sehen will. */
export const ZUERST = 8;

/** Höchstens so viele Seiten je Stunde; danach gilt die Stunde als so vollständig, wie sie ist. */
const SEITEN = 12;

export type Verkehrswahl = "alle" | "zuege" | "strasse";
/** Was die Tafel zeigt: Abfahrt oder Ankunft an einem Halt. */
export interface Tafelwahl { ort: string; art: "ab" | "an"; verkehr: Verkehrswahl }

/** Verkehrsklassen des Servers je Wahl auf der Seite. */
export const VERKEHR: Record<Verkehrswahl, string> = { alle: "", zuege: "zug,sbahn", strasse: "stadtbahn,bus,faehre,sonst" };

const zwei = (n: number) => String(n).padStart(2, "0");

/** Die Adresse einer Seite der Tafel ab `zeit` („2026-12-16 17:00“). */
export function tafelAdresse({ ort, art, verkehr }: Tafelwahl, zeit: string) {
  const q = new URLSearchParams({ bahnhof: ort, art, zeit });
  if (VERKEHR[verkehr]) q.set("verkehr", VERKEHR[verkehr]);
  return `/karte/tafel?${q}` as const;
}

/** „10 A-B“ wird „10“: die Abschnitte passen nicht in die Zeile. */
export const gleisNummer = (g: string | null | undefined) => String(g ?? "").trim().split(/\s+/)[0] ?? "";

const schluessel = (z: Tafelzeile) => `${z.soll}|${z.linie}|${z.nummer ?? ""}|${z.richtung}`;
// soll kommt in Ortszeit: „2026-12-16T17:04:00+01:00“
const inStunde = (z: Tafelzeile, tag: string, stunde: number) => z.soll.slice(0, 10) === tag && Number(z.soll.slice(11, 13)) === stunde;

/** Was von einer Stunde geladen ist. weiter: ab wann die nächste Seite fragt, null, wenn die Stunde fertig ist. */
export interface Stundenstand { zeilen: Tafelzeile[]; fertig: boolean; seiten: number; weiter: string | null }
type Seite = Pick<Tafel, "zeilen">;

/**
 * Nimmt eine Seite der Tafel in den Stand einer Stunde auf: { zeilen, fertig, weiter }.
 * zeilen: alle Fahrten der Stunde, nach Plan geordnet, ohne doppelte. fertig: die Stunde ist vollständig.
 * weiter: ab wann die nächste Seite fragt.
 */
export function nimmSeite(stand: Pick<Stundenstand, "zeilen"> & Partial<Stundenstand>, seite: Seite, tag: string, stunde: number): Stundenstand {
  const bekannt = new Set(stand.zeilen.map(schluessel));
  const zeilen = [...stand.zeilen];
  let neu = 0;
  for (const z of seite.zeilen ?? []) {
    if (!inStunde(z, tag, stunde) || bekannt.has(schluessel(z))) continue;
    bekannt.add(schluessel(z));
    zeilen.push(z);
    neu++;
  }
  zeilen.sort((a, b) => a.soll.localeCompare(b.soll));
  const letzte = seite.zeilen?.at(-1);
  // Die Seite reicht über die Stunde hinaus oder ist leer: mehr kommt nicht. Brachte sie nichts Neues, dreht sie sich im Kreis.
  const ueber = !letzte || letzte.soll.slice(0, 13) > `${tag}T${zwei(stunde)}`;
  const seiten = (stand.seiten ?? 0) + 1;
  const fertig = ueber || neu === 0 || seiten >= SEITEN;
  return { zeilen, fertig, seiten, weiter: fertig ? null : letzte!.soll.slice(0, 10) + " " + letzte!.soll.slice(11, 16) };
}

/** Die erste Seite einer Stunde: ab der vollen Stunde. */
export const ersteZeit = (tag: string, stunde: number) => `${tag} ${zwei(stunde)}:00`;

/**
 * Lädt eine Stunde: die erste Seite, mit `alle` auch die übrigen. hole(adresse) liefert eine Seite.
 * stand: was schon da ist (aus einem früheren Aufruf), sonst leer.
 */
export async function ladeStunde(hole: (adresse: ReturnType<typeof tafelAdresse>) => Promise<Seite>, wahl: Tafelwahl, tag: string, stunde: number,
  { alle = false, stand = null }: { alle?: boolean; stand?: Stundenstand | null } = {}) {
  let s: Stundenstand = stand ?? { zeilen: [], fertig: false, seiten: 0, weiter: ersteZeit(tag, stunde) };
  if (!stand) s = nimmSeite(s, await hole(tafelAdresse(wahl, s.weiter!)), tag, stunde);
  while (alle && !s.fertig) s = nimmSeite(s, await hole(tafelAdresse(wahl, s.weiter!)), tag, stunde);
  return s;
}

/**
 * Eine Zeile des Servers als Fahrt für die Tafel. Ohne Meldung zu dieser Fahrt ist `verspaetung` null;
 * dann sagt Fahrt „ohne Echtzeit“.
 */
export function fahrt(z: Tafelzeile) {
  const ausfall = z.status === "ausgefallen" || z.status === "halt_entfaellt";
  const gleis = gleisNummer(z.gleis);
  const neu = gleisNummer(z.gleis_ist);
  const neuesGleis = neu && neu !== gleis ? neu : "";
  const echtzeit = ausfall || z.verspaetung_min != null;
  return {
    zeit: z.soll.slice(11, 16),
    minute: z.soll.slice(14, 16),
    linie: zugTitel(z.linie, z.nummer),
    ziel: z.richtung,
    gleis,
    neuesGleis,
    verspaetung: !echtzeit ? null : ausfall ? 0 : Math.max(0, Math.round(z.verspaetung_min!)),
    ausfall,
  };
}

/** Ob eine Stunde mehr hat, als sie zuerst zeigt. */
export const hatMehr = (s: Stundenstand) => s.zeilen.length > ZUERST || !s.fertig;

/** Der Text des Knopfs unter einer Stunde. */
export function mehrText(s: Stundenstand, stunde: number, art: "ab" | "an", offen: boolean | undefined) {
  if (offen) return "Weniger zeigen";
  const was = art === "an" ? "Ankünfte" : "Abfahrten";
  return s.fertig ? `Alle ${s.zeilen.length} ${was} um ${stunde} Uhr` : `Alle ${was} um ${stunde} Uhr`;
}

/** Der Name des Zugs wie beim Server (Dimension zugnummer): Linie und Nummer der Fahrt, etwa „S19 32005“; "" ohne Nummer. */
export const zugName = (z: Pick<Tafelzeile, "linie" | "nummer"> | null | undefined) => (z?.linie && z?.nummer ? `${z.linie} ${z.nummer}` : "");

