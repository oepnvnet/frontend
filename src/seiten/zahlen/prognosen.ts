// Wie gut die Echtzeit die Ankunft vorhersagte, aus GET /karte/prognosen?tag=. Je Vorlauf (30, 15, 5 Minuten vor der
// tatsächlichen Ankunft): wie oft die damalige Angabe auf eine Minute genau war, wie oft auf drei.

import { zahl, zehntel } from "../../lib/zeit.ts";
import type { Prognosen } from "../../lib/antworten.ts";

/** Der Vorlauf in Worten, am Satzanfang groß: vorlauf(30) → „Eine halbe Stunde“, vorlauf(30, false) → „eine halbe Stunde“. */
const VORLAUF: Partial<Record<number, string>> = { 5: "fünf Minuten", 10: "zehn Minuten", 15: "eine Viertelstunde", 30: "eine halbe Stunde", 60: "eine Stunde" };
export function vorlauf(min: number, gross = true) {
  const wort = VORLAUF[min] ?? `${zahl(min)} Minuten`;
  return gross ? wort.charAt(0).toUpperCase() + wort.slice(1) : wort;
}

/** Ein Balken, in Prozent der geprüften Halte. */
export interface Prognosereihe { vor: number; genau1: number; bis3: number; mehr: number }

/**
 * Die Reihen für das Bild, der längste Vorlauf zuerst: [{ vor, genau1, bis3, mehr }] in Prozent, zusammen 100.
 * genau1: höchstens 1 Minute daneben, bis3: mehr als 1 bis 3 Minuten, mehr: über 3 Minuten. Ohne Halte: null.
 */
export function reihen(p: Pick<Prognosen, "gesamt"> | null | undefined): Prognosereihe[] | null {
  const stufen = (p?.gesamt ?? []).filter((s) => s.halte > 0);
  if (!stufen.length) return null;
  return [...stufen]
    .sort((a, b) => b.vor_min - a.vor_min)
    .map((s) => ({ vor: s.vor_min, genau1: s.genau1, bis3: Math.max(0, s.genau3 - s.genau1), mehr: Math.max(0, 100 - s.genau3) }));
}

/**
 * Überschrift und Satz: { titel, satz }. Die Überschrift sagt, wie es mit dem kürzesten Vorlauf stand, der Satz, wie
 * mit dem längsten, und in welche Richtung die Angaben danebenlagen. `tagImSatz`: „Gestern“, „Am 3. Dezember“ …
 */
export function satzPrognosen(p: Pick<Prognosen, "gesamt"> | null | undefined, tagImSatz: string) {
  const stufen = (p?.gesamt ?? []).filter((s) => s.halte > 0).sort((a, b) => b.vor_min - a.vor_min);
  if (!stufen.length) return null;
  const kurz = stufen.at(-1)!, lang = stufen[0];
  const titel = `${vorlauf(kurz.vor_min)} vorher stimmte die Anzeige bei ${zehntel(kurz.genau3)} Halten auf 3 Minuten genau`;
  let satz = stufen.length > 1 ? `${tagImSatz}, ${vorlauf(lang.vor_min, false)} vor der Ankunft, waren es ${zehntel(lang.genau3, { nominativ: true })}.` : "";
  const spaeter = stufen.map((s) => -s.neigung);
  if (spaeter.every((m) => m >= 0.5)) {
    const von = Math.round(Math.min(...spaeter)), bis = Math.round(Math.max(...spaeter));
    const minuten = von === bis ? `${zahl(von)} ${von === 1 ? "Minute" : "Minuten"}` : `${zahl(von)} bis ${zahl(bis)} Minuten`;
    satz += `${satz ? " " : ""}Im Schnitt kamen Bus und Bahn ${minuten} später als angezeigt.`;
  } else if (spaeter.every((m) => m <= -0.5)) {
    satz += `${satz ? " " : ""}Im Schnitt kamen Bus und Bahn früher als angezeigt.`;
  }
  return { titel, satz };
}
