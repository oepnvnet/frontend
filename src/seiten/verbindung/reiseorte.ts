// Welche Orte der Server zur Eingabe gefunden hat. Wer „Frankfurt“ tippt, soll sehen, ob Oder oder Main gemeint ist.

import { holeEinmal, type Holen } from "../../lib/daten.ts";
import { tag } from "../../lib/zeit.ts";
import type { Reiseort } from "../../lib/antworten.ts";

const schlicht = (t: string) => t.toLowerCase().replace(/hauptbahnhof/g, "hbf").replace(/[^a-zäöüß0-9]/g, "");

/** Ob der gefundene Ort anders heißt als die Eingabe; „Hbf“ und „Hauptbahnhof“ sind dasselbe. */
export const andersGefunden = (o: Pick<Reiseort, "eingabe" | "name">) => schlicht(o.eingabe) !== schlicht(o.name);

/**
 * Wo ein gefundener Halt liegt, wenn er anders heißt als die Eingabe: „Brandenburg“, oder „Sankt Augustin,
 * Nordrhein-Westfalen“, wenn der Name die Stadt nicht nennt. Sonst "".
 */
export async function lageDazu(o: Reiseort, lies: Holen = holeEinmal) {
  if (!andersGefunden(o)) return "";
  // Neuere Server nennen die Gemeinde selbst; sie unterscheidet „Frankfurt (Oder)“ schon im Namen
  if (o.gemeinde) return schlicht(o.name).includes(schlicht(o.gemeinde.split(/[\s(,]/)[0])) ? "" : o.gemeinde;
  const d = await lies("/editor/werte", { dimension: "bahnhof", suche: o.name, frage: { von: tag(-1), bis: tag(-1) } }).catch(() => null);
  const [stadt = "", land = ""] = (d?.werte?.find((w) => w.wert === o.name)?.zusatz ?? "").split(" · ").map((t) => t.trim()).filter((t) => t !== "unbekannt");
  const genannt = schlicht(o.name).includes(schlicht(stadt.split(/[\s(,]/)[0]));
  return [genannt ? "" : stadt, land === stadt ? "" : land].filter(Boolean).join(", ");
}

/** Andere Städte, die ebenso heißen wie die Eingabe: [{ name (der Halt), stadt (wie sie auf der Seite steht) }]. */
export const auchMoeglich = (o: Reiseort) => (o.auch ?? []).map((a) => ({ name: a.name, stadt: a.gemeinde || a.name }));
