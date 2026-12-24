// Die Suche im Kopf: Halte, Orte, Linien und Züge in einer Liste. Was sie findet und wohin ein Treffer führt.

import { pfad, type Frage } from "./weg.svelte.ts";
import { zugGesagt } from "./zuege.ts";
import type { Suchart } from "./suchlauf.ts";

const art = (dimension: string, name: string): Suchart<{ wert: string; name: string }> => ({
  dimension, name, je: 4, umlaute: dimension === "bahnhof" || dimension === "gemeinde", eintrag: (w) => ({ wert: `${dimension}\n${w.wert}`, name: dimension === "zugnummer" ? zugGesagt(w.wert) : w.wert }),
});

/** Die Gruppen der Suche; der Wert eines Eintrags trägt seine Art: "bahnhof\nKöln Hbf". */
export const ARTEN = [art("bahnhof", "Halte"), art("gemeinde", "Orte"), art("linie", "Linien"), art("zugnummer", "Züge")];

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
