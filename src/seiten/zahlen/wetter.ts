// Pünktlichkeit nach Wetterwarnung aus GET /muster/zusammenhang?tag= (Felder `schwere` und `ereignisse`). Die
// Warnungen des Deutschen Wetterdienstes gelten am Ort des Halts zur Zeit der Ankunft.

import { zahl } from "../../lib/zeit.ts";
import { paar, zeitraum } from "./text.ts";
import type { Zusammenhang } from "../../lib/antworten.ts";

/** Die Stufen des Wetterdienstes: Name in der Reihe und wie die Überschrift sie nennt („bei …“). */
export const STUFEN: { wert: string; name: string; bei?: string; filter: string }[] = [
  // filter: der Wert der Dimension wetter in /erkunden, damit ein Klick auf die Stufe genau sie zeigt
  { wert: "keine Warnung", name: "ohne Warnung", filter: "keine Warnung" },
  { wert: "Minor", name: "Wetterwarnung", bei: "einfachen Warnungen", filter: "Wetterwarnung" },
  { wert: "Moderate", name: "markante Warnung", bei: "markanten Warnungen", filter: "markante Wetterwarnung" },
  { wert: "Severe", name: "Unwetterwarnung", bei: "Unwetterwarnungen", filter: "Unwetterwarnung" },
  { wert: "Extreme", name: "extreme Unwetterwarnung", bei: "extremen Unwetterwarnungen", filter: "extreme Unwetterwarnung" },
];

/** Ab so vielen Prozentpunkten unter dem Wert ohne Warnung heißt es „deutlich unpünktlicher“. */
export const DEUTLICH = 2;
/** Eine einzelne Warnung (Frost, Glätte …) nennt der Satz nur mit mindestens so vielen Halten. */
export const MIN_HALTE_EREIGNIS = 1_000_000;

/** „ERGIEBIGER DAUERREGEN“ → „Ergiebiger Dauerregen“: erstes und letztes Wort groß, die übrigen klein. */
export function ereignisName(wert: string) {
  const w = wert.toLowerCase().split(/\s+/);
  const gross = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
  return w.map((x, i) => (i === 0 || i === w.length - 1 ? gross(x) : x)).join(" ");
}

/** Eine Stufe der Wetterwarnung; basis: ohne Warnung. filter und bei wie in STUFEN. */
export interface Wetterreihe { wert: string; name: string; bei?: string; filter: string; anteil: number; halte: number; basis: boolean }
interface Wetterbild { reihen: Wetterreihe[]; basis: number; von: string; bis: string; schlimmstes: { name: string; anteil: number } | null }

/**
 * Die Reihen für das Bild: { reihen: [{ name, anteil, halte, basis }], basis, von, bis, schlimmstes }.
 * basis ist der Anteil ohne Warnung; schlimmstes die einzelne Warnung mit dem tiefsten Anteil unter der Basis, mit
 * genug Halten, oder null. Ohne Basis oder ohne eine Stufe mit Warnung: null.
 */
export function wetter(z: Pick<Zusammenhang, "schwere" | "ereignisse" | "von" | "bis"> | null | undefined): Wetterbild | null {
  const nach = new Map((z?.schwere ?? []).filter((x) => x.puenktlich != null).map((x) => [x.wert, x]));
  const reihen = STUFEN.filter((s) => nach.has(s.wert)).map((s) => ({ ...s, anteil: nach.get(s.wert)!.puenktlich!, halte: nach.get(s.wert)!.halte, basis: s.wert === "keine Warnung" }));
  const basis = reihen.find((r) => r.basis)?.anteil;
  if (!z || basis == null || reihen.length < 2) return null;
  const kandidaten = (z.ereignisse ?? []).filter((e) => e.wert !== "keine Warnung" && e.puenktlich != null && e.halte >= MIN_HALTE_EREIGNIS && e.puenktlich < basis);
  const tiefstes = kandidaten.length ? kandidaten.reduce((a, b) => (b.puenktlich! < a.puenktlich! ? b : a)) : null;
  return { reihen, basis, von: z.von, bis: z.bis, schlimmstes: tiefstes && { name: ereignisName(tiefstes.wert), anteil: tiefstes.puenktlich! } };
}

/** Überschrift und Satz: { titel, satz }. */
export function satzWetter(w: Wetterbild, jetzt = new Date()) {
  const stufen = w.reihen.filter((r) => !r.basis);
  const erste = stufen.find((r) => w.basis - r.anteil >= DEUTLICH);
  let titel: string, vergleich: Wetterreihe;
  if (!erste) {
    titel = "Wetterwarnungen änderten an der Pünktlichkeit wenig";
    vergleich = stufen.reduce((a, b) => (b.anteil < a.anteil ? b : a));
  } else {
    titel = erste === stufen[0] ? `Schon bei ${erste.bei} kamen Bus und Bahn öfter zu spät` : `Erst bei ${erste.bei} kamen Bus und Bahn deutlich öfter zu spät`;
    vergleich = erste;
  }
  const [a, b] = paar(w.basis, vergleich.anteil);
  let satz = `${zeitraum(w.von, w.bis, jetzt)} waren ohne Warnung des Wetterdienstes ${a} Prozent der Halte pünktlich, bei ${vergleich.bei} ${b}.`;
  if (w.schlimmstes) satz += ` Am unpünktlichsten war es bei der Warnung „${w.schlimmstes.name}“: ${zahl(w.schlimmstes.anteil, 1)} Prozent.`;
  return { titel, satz };
}
