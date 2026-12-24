// Die Anzeige im Vollbild: die nächsten Abfahrten oder Ankünfte eines Halts ab jetzt, groß wie am Bahnsteig, aus
// GET /karte/tafel. Sie frischt sich jede halbe Minute auf.

import { ausfallText, gleisNummer, ladeZeitraum, VERKEHR, zielAnDerTafel, zugAnDerTafel, type Tafelwahl } from "./tafel.ts";
import type { Stufe } from "@oepnvnet/style";
import type { Tafelzeile } from "../../lib/antworten.ts";

/** So viele Zeilen zeigt die Anzeige höchstens. */
export const ZEILEN = 12;

/** So oft fragt die Anzeige neu, in Millisekunden. */
export const TAKT = 30_000;

const ORTSZEIT = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

/** Ein Zeitpunkt in deutscher Ortszeit, wie die Tafel ihn nimmt: „2026-12-17 08:05“. */
export const ortszeit = (jetzt = new Date()) => ORTSZEIT.format(jetzt).replace(",", "");

/** Die Uhrzeit oben in der Anzeige: „08:05“. */
export const uhrzeit = (jetzt = new Date()) => ortszeit(jetzt).slice(11, 16);

// So weit zurück stehen noch Verspätete auf der Tafel, und so weit voraus sucht die Anzeige, in Stunden
const ZURUECK = 6, VORAUS = 6;
const minuten = (jetzt: Date, m: number) => ortszeit(new Date(jetzt.getTime() + m * 60_000));

/** Wann eine Fahrt wohl weg ist: Plan plus Verspätung. */
const wegUm = (z: Tafelzeile) => Date.parse(z.soll) + Math.max(0, z.verspaetung_min ?? 0) * 60_000;

/** Lädt so viele Fahrten ab jetzt (eine Minute zurück, damit eine am Bahnsteig noch dasteht), wie die Anzeige braucht. */
export async function ladeAnzeige(hole: Parameters<typeof ladeZeitraum>[0], wahl: Tafelwahl, jetzt = new Date()) {
  const ab = minuten(jetzt, -1);
  const genug = (zeilen: Tafelzeile[], sicher: string) => zeilen.filter((z) => wegUm(z) >= jetzt.getTime() - 60_000 && ortszeit(new Date(wegUm(z))) < sicher).length >= ZEILEN;
  const s = await ladeZeitraum(hole, wahl, minuten(jetzt, -60 * ZURUECK), minuten(jetzt, 60 * VORAUS), genug, { zeilen: [], stroeme: [{ klassen: VERKEHR[wahl.verkehr], ab }] });
  return s.zeilen;
}

export interface Anzeigezeile { schluessel: string; zeit: string; linie: string; ziel: string; gleis: string; neuesGleis: boolean; hinweis: string; stufe: Stufe | ""; ausfall: boolean }

/**
 * Die Zeilen der Anzeige: die `anzahl` Fahrten, die als Nächstes abfahren (Plan plus Verspätung), nach Plan geordnet. So
 * verdrängen zwölf Verspätete nicht den Zug, der pünktlich in zwei Minuten fährt.
 * Je Zeile { schluessel, zeit, linie, ziel, gleis, neuesGleis, hinweis, stufe, ausfall }: hinweis „+5“, „fällt aus“, „hält nicht“.
 */
export function anzeigeZeilen(zeilen: Tafelzeile[], jetzt = new Date(), anzahl = ZEILEN): Anzeigezeile[] {
  return zeilen
    .filter((z) => wegUm(z) >= jetzt.getTime() - 60_000)
    .sort((a, b) => wegUm(a) - wegUm(b) || a.soll.localeCompare(b.soll))
    .slice(0, anzahl)
    .sort((a, b) => a.soll.localeCompare(b.soll))
    .map((z) => {
      const ausfall = !!ausfallText(z);
      const v = z.verspaetung_min == null ? null : Math.max(0, Math.round(z.verspaetung_min));
      const gleis = gleisNummer(z.gleis), neu = gleisNummer(z.gleis_ist);
      return {
        schluessel: `${z.soll}|${z.linie}|${z.nummer ?? ""}|${z.richtung}`, zeit: z.soll.slice(11, 16), linie: zugAnDerTafel(z), ziel: zielAnDerTafel(z),
        gleis: ausfall ? "" : neu || gleis, neuesGleis: !!neu && neu !== gleis, ausfall,
        hinweis: z.status === "halt_entfaellt" ? "hält nicht" : ausfall ? "fällt aus" : v! > 0 ? `+${v}` : "", stufe: ausfall || v! >= 10 ? "schlecht" : v! > 0 ? "zaeh" : "",
      };
    });
}
