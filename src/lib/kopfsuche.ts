// Die Suche im Kopf: Halte, Orte, Linien und Züge in einer Liste. Was sie findet und wohin ein Treffer führt.

import { pfad, type Frage } from "./weg.svelte.ts";
import type { Wert } from "./antworten.ts";

/** Die Gruppen der Suche: Dimension beim Server und Name der Gruppe. */
export const ARTEN: [dimension: string, name: string][] = [["bahnhof", "Halte"], ["gemeinde", "Orte"], ["linie", "Linien"], ["zugnummer", "Züge"]];

/** So viele Treffer zeigt jede Gruppe. */
export const JE_GRUPPE = 4;

/**
 * Formt die Antworten von /editor/werte (je Art eine, in der Reihenfolge von ARTEN; fehlende sind null) zu den
 * Gruppen der Suche. Der Wert eines Eintrags trägt die Art: "bahnhof\nKöln Hbf".
 */
export function gruppenAus(antworten: ({ werte: Wert[] } | null | undefined)[]) {
  return ARTEN.map(([art, name], i) => ({
    name,
    eintraege: (antworten[i]?.werte ?? []).slice(0, JE_GRUPPE).map((w) => ({ wert: `${art}\n${w.wert}`, name: w.wert })),
  })).filter((g) => g.eintraege.length);
}

/**
 * Wohin ein Treffer führt: Halte und Orte, Linien und Züge auf ihre Seite.
 * frage: was die Adresse gerade wählt; ein Tag geht mit.
 */
export function ziel(eintrag: { wert: string }, frage: Frage = {}) {
  const [art, wert] = String(eintrag.wert).split("\n");
  if (art === "bahnhof" || art === "gemeinde") return pfad("ort", wert, { tag: frage.tag });
  if (art === "zugnummer") return pfad("zug", wert);
  if (art === "linie") return pfad("linie", wert);
  return pfad("erkunden", { von: frage.tag, bis: frage.tag, [art]: wert });
}
