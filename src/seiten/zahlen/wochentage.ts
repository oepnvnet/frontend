// Die Tage vor dem gewählten aus GET /muster/zahlen?tag= (Feld `tage`), nach Wochentag geordnet.

import { tag as heute } from "../../lib/zeit.ts";
import { mittel, paar, zeitraum } from "./text.ts";
import type { Tageszahlen } from "../../lib/antworten.ts";

export const WOCHENTAGE = [
  { kurz: "Mo", adverb: "montags", name: "Montag" }, { kurz: "Di", adverb: "dienstags", name: "Dienstag" }, { kurz: "Mi", adverb: "mittwochs", name: "Mittwoch" },
  { kurz: "Do", adverb: "donnerstags", name: "Donnerstag" }, { kurz: "Fr", adverb: "freitags", name: "Freitag" }, { kurz: "Sa", adverb: "samstags", name: "Samstag" },
  { kurz: "So", adverb: "sonntags", name: "Sonntag" },
];

/** Wochentag eines Tags JJJJ-MM-TT: 0 Montag … 6 Sonntag. */
export const wochentag = (t: string) => (new Date(t + "T12:00:00Z").getUTCDay() + 6) % 7;

/** So oft muss jeder Wochentag vorkommen, damit die Aussage trägt. */
export const MIN_JE_TAG = 2;

export interface Wochenspalte { kurz: string; adverb: string; name: string; tage: { tag: string; anteil: number; mit: number }[]; mittel: number }
interface Wochenbild { spalten: Wochenspalte[]; von: string; bis: string }

/**
 * Die Tage je Wochentag: { spalten, von, bis } mit spalten[0] Montag … [6] Sonntag, je { kurz, adverb, tage, mittel }.
 * tage: [{ tag, anteil, mit }] in zeitlicher Folge, mittel gewogen mit den Halten mit Echtzeit.
 * Der laufende Tag fehlt, weil er noch nicht fertig ist. null, wenn ein Wochentag zu selten vorkommt.
 */
export function wochentage(tage: Tageszahlen[] = [], jetzt = new Date()): Wochenbild | null {
  const fertig = tage
    .filter((t) => t.puenktlichkeit != null && t.mit_echtzeit > 0 && t.tag < heute(0, jetzt))
    .sort((a, b) => (a.tag < b.tag ? -1 : 1));
  const spalten = WOCHENTAGE.map((w): Wochenspalte => ({ ...w, tage: [], mittel: NaN }));
  for (const t of fertig) spalten[wochentag(t.tag)].tage.push({ tag: t.tag, anteil: t.puenktlichkeit!, mit: t.mit_echtzeit });
  if (spalten.some((s) => s.tage.length < MIN_JE_TAG)) return null;
  for (const s of spalten) s.mittel = mittel(s.tage, "anteil", "mit")!;
  return { spalten, von: fertig[0].tag, bis: fertig.at(-1)!.tag };
}

/** Liegen bester und schlechtester Wochentag weniger als so viele Prozentpunkte auseinander, sind sie ähnlich. */
export const AEHNLICH = 1.5;

/** Überschrift und Satz: { titel, satz, beste, schlechteste } (die beiden als Index 0 … 6). */
export function satzWochentage(w: Wochenbild, jetzt = new Date()) {
  const s = w.spalten;
  const beste = s.reduce((a, x, i) => (x.mittel > s[a].mittel ? i : a), 0);
  const schlechteste = s.reduce((a, x, i) => (x.mittel < s[a].mittel ? i : a), 0);
  const [b, c] = paar(s[beste].mittel, s[schlechteste].mittel);
  const satz = `${zeitraum(w.von, w.bis, jetzt)} waren ${s[beste].adverb} im Schnitt ${b} Prozent der Halte pünktlich, ${s[schlechteste].adverb} nur ${c}.`;
  if (s[beste].mittel - s[schlechteste].mittel < AEHNLICH) {
    const [u, o] = paar(s[schlechteste].mittel, s[beste].mittel);
    return { titel: "An allen Wochentagen waren Bus und Bahn ähnlich pünktlich", satz: `${zeitraum(w.von, w.bis, jetzt)} waren an jedem Wochentag im Schnitt ${u} bis ${o} Prozent der Halte pünktlich.`, beste, schlechteste };
  }
  const titel = `${s[beste].adverb[0].toUpperCase()}${s[beste].adverb.slice(1)} waren Bus und Bahn am pünktlichsten`;
  return { titel, satz, beste, schlechteste };
}
