// Der Kopf der Zahlenseite: wie groß die Aufzeichnung ist, und der Zähler, der mit der gemessenen Rate weiterläuft.
// Antworten: GET /start/zahlen (Stand mit alter_s) und GET /start/live (frische Zählung).

import { tag } from "../../lib/zeit.ts";
import { datum } from "./text.ts";
import type { Livestand, Startzahlen } from "../../lib/antworten.ts";
import type { Stueck } from "../../lib/typen.ts";

interface Basis { zeilen: number; rate: number; t0: number }

/**
 * Wovon der Zähler ausgeht: { zeilen, rate, t0 }. Zum Zeitpunkt t0 (Millisekunden auf derselben Uhr wie `uhr`)
 * waren es `zeilen`, seitdem kommen `rate` je Sekunde dazu. Der Stand von /start/zahlen ist alter_s Sekunden alt.
 */
export function basisAus(stand: Pick<Startzahlen, "zeilen_gesamt" | "zeilen_je_s" | "alter_s">, uhr: number): Basis {
  return { zeilen: stand.zeilen_gesamt, rate: Math.max(0, stand.zeilen_je_s || 0), t0: uhr - (stand.alter_s || 0) * 1000 };
}

/** Der Wert, den der Zähler zur Zeit `uhr` zeigt. Er läuft nie zurück: `bisher` ist der zuletzt gezeigte Wert. */
export function zaehle(basis: Basis, uhr: number, bisher = 0) {
  return Math.max(bisher, Math.floor(basis.zeilen + (basis.rate * Math.max(0, uhr - basis.t0)) / 1000));
}

/**
 * Nach einer frischen Zählung (/start/live) läuft der Zähler mit ihrer Rate weiter. Lag die Anzeige schon vorn
 * (die Quellen liefern in Paketen), zählt sie von dort weiter, bis die Messung sie einholt.
 */
export function basisNachLive(live: Pick<Livestand, "zeilen_gesamt" | "zeilen_je_s">, uhr: number, gezeigt: number): Basis {
  return { zeilen: Math.max(live.zeilen_gesamt, gezeigt), rate: Math.max(0, live.zeilen_je_s || 0), t0: uhr };
}

/**
 * Der Kopf als Teile: { seit, satz }. `seit`: der erste Tag der Aufzeichnung („6. Oktober“). `satz`: was der Zähler
 * zählt, als [text, fett]-Paare. Rate und Zahl der Halte stehen nicht da: damit kann niemand etwas anfangen.
 */
export function kopf(stand: Pick<Startzahlen, "aufzeichnung_ab">, jetzt = new Date()): { seit: string; satz: Stueck[] } {
  const seit = datum(tag(0, new Date(stand.aufzeichnung_ab)), jetzt);
  return { seit, satz: [["Das sind Fahrpläne, Verspätungen, Ausfälle, Aufzüge und Leihräder."]] };
}
