// Die Anzeige im Vollbild: die nächsten Abfahrten oder Ankünfte eines Halts ab jetzt, groß wie am Bahnsteig, aus
// GET /karte/tafel. Sie frischt sich jede halbe Minute auf.

import { gleisNummer, tafelAdresse } from "./tafel.js";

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
export const anzeigeAdresse = (wahl, jetzt = new Date()) => tafelAdresse(wahl, ortszeit(new Date(jetzt.getTime() - 60_000)));

const schluessel = (z) => `${z.soll}|${z.linie}|${z.nummer ?? ""}|${z.richtung}`;

/**
 * Die Zeilen der Anzeige aus einer oder mehreren Seiten der Tafel: die nächsten `anzahl` Fahrten, die noch nicht weg
 * sind (Plan plus Verspätung liegt höchstens eine Minute zurück), nach Plan geordnet, jede einmal.
 * Je Zeile { schluessel, zeit, linie, ziel, gleis, neuesGleis, hinweis, stufe }: hinweis „+5“ oder „fällt aus“.
 */
export function anzeigeZeilen(seiten, jetzt = new Date(), anzahl = ZEILEN) {
  const gesehen = new Set();
  const alle = [];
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
        schluessel: schluessel(z), zeit: z.soll.slice(11, 16), linie: z.linie, ziel: z.richtung, gleis: neu || gleis, neuesGleis: !!neu && neu !== gleis,
        hinweis: ausfall ? "fällt aus" : v > 0 ? `+${v}` : "", stufe: ausfall || v >= 10 ? "schlecht" : v > 0 ? "zaeh" : "",
      };
    });
}

/** Die Zeit, ab der die nächste Seite fragt: die Minute der letzten Zeile; null, wenn die Seite leer ist. */
export const naechsteZeit = (seite) => {
  const l = seite?.zeilen?.at(-1);
  return l ? `${l.soll.slice(0, 10)} ${l.soll.slice(11, 16)}` : null;
};
