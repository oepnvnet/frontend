// Die Grundlage einer Antwort auf „Wann fahre ich am besten los?“ für „So wurde gerechnet“.

import { wort, type Reiseantwort } from "./rangliste.ts";

/**
 * „Grundlage sind 13 Werktage vom 30. November bis 16. Dezember, von Köln Hbf nach Koblenz Hauptbahnhof.“
 * Die Namen sind die, die der Server zur Eingabe gefunden hat; so fällt auf, wenn er einen anderen Ort nahm.
 */
export function grundlage(antwort: Reiseantwort) {
  const tage = antwort.tage ?? [];
  if (!tage.length) return "";
  const [eins, , genitiv] = wort(antwort.tagesart);
  const lang = (t: string) => new Date(t + "T12:00:00Z").toLocaleDateString("de-DE", { day: "numeric", month: "long", timeZone: "UTC" });
  const strecke = antwort.von?.name && antwort.nach?.name ? `, von ${antwort.von.name} nach ${antwort.nach.name}` : "";
  if (tage.length === 1) return `Grundlage ist ein ${eins}, der ${lang(tage[0])}${strecke}.`;
  return `Grundlage sind ${tage.length} ${genitiv} vom ${lang(tage[0])} bis ${lang(tage.at(-1)!)}${strecke}.`;
}
