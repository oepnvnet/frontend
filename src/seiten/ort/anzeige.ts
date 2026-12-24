// Die Anzeige im Vollbild: die nächsten Abfahrten oder Ankünfte eines Halts ab jetzt, groß wie am Bahnsteig, aus
// GET /karte/tafel. Sie frischt sich jede halbe Minute auf.

import { zugTitel } from "../../lib/zuege.ts";
import { gleisNummer, tafelAdresse, type Tafelwahl } from "./tafel.ts";
import type { Stufe } from "@oepnvnet/style";
import type { Tafel, Tafelzeile } from "../../lib/antworten.ts";

/** So viele Zeilen zeigt die Anzeige höchstens. */
export const ZEILEN = 12;

/** So oft fragt die Anzeige neu, in Millisekunden. */
export const TAKT = 30_000;

const ORTSZEIT = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

/** Ein Zeitpunkt in deutscher Ortszeit, wie die Tafel ihn nimmt: „2026-12-17 08:05“. */
export const ortszeit = (jetzt = new Date()) => ORTSZEIT.format(jetzt).replace(",", "");

/** Die Uhrzeit oben in der Anzeige: „08:05“. */
export const uhrzeit = (jetzt = new Date()) => ortszeit(jetzt).slice(11, 16);

/** Die Adresse der ersten Seite: ab der laufenden Minute, eine Minute zurück, damit eine Fahrt am Bahnsteig noch dasteht. */
export const anzeigeAdresse = (wahl: Tafelwahl, jetzt = new Date()) => tafelAdresse(wahl, ortszeit(new Date(jetzt.getTime() - 60_000)));

const schluessel = (z: Tafelzeile) => `${z.soll}|${z.linie}|${z.nummer ?? ""}|${z.richtung}`;

export interface Anzeigezeile { schluessel: string; zeit: string; linie: string; ziel: string; gleis: string; neuesGleis: boolean; hinweis: string; stufe: Stufe | "" }

/**
 * Die Zeilen der Anzeige aus einer oder mehreren Seiten der Tafel: die nächsten `anzahl` Fahrten, die noch nicht weg
 * sind (Plan plus Verspätung liegt höchstens eine Minute zurück), nach Plan geordnet, jede einmal.
 * Je Zeile { schluessel, zeit, linie, ziel, gleis, neuesGleis, hinweis, stufe }: hinweis „+5“ oder „fällt aus“.
 */
export function anzeigeZeilen(seiten: (Pick<Tafel, "zeilen"> | null | undefined)[], jetzt = new Date(), anzahl = ZEILEN): Anzeigezeile[] {
  const gesehen = new Set<string>();
  const alle: Tafelzeile[] = [];
  for (const s of seiten) for (const z of s?.zeilen ?? []) {
    const k = schluessel(z);
    if (gesehen.has(k)) continue;
    gesehen.add(k);
    alle.push(z);
  }
  return alle
    .filter((z) => Date.parse(z.soll) + Math.max(0, z.verspaetung_min ?? 0) * 60_000 >= jetzt.getTime() - 60_000)
    .sort((a, b) => a.soll.localeCompare(b.soll))
    .slice(0, anzahl)
    .map((z) => {
      const ausfall = z.status === "ausgefallen" || z.status === "halt_entfaellt";
      const v = z.verspaetung_min == null ? null : Math.max(0, Math.round(z.verspaetung_min));
      const gleis = gleisNummer(z.gleis), neu = gleisNummer(z.gleis_ist);
      return {
        schluessel: schluessel(z), zeit: z.soll.slice(11, 16), linie: zugTitel(z.linie, z.nummer), ziel: z.richtung, gleis: neu || gleis, neuesGleis: !!neu && neu !== gleis,
        hinweis: ausfall ? "fällt aus" : v! > 0 ? `+${v}` : "", stufe: ausfall || v! >= 10 ? "schlecht" : v! > 0 ? "zaeh" : "",
      };
    });
}

/** Die Zeit, ab der die nächste Seite fragt: die Minute der letzten Zeile; null, wenn die Seite leer ist. */
export const naechsteZeit = (seite: Pick<Tafel, "zeilen"> | null | undefined) => {
  const l = seite?.zeilen?.at(-1);
  return l ? `${l.soll.slice(0, 10)} ${l.soll.slice(11, 16)}` : null;
};
