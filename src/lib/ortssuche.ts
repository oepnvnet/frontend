// Namen von Orten: was neben einem Treffer der Suche steht und wie jemand ohne Umlaute schreibt.

type Treffer = { wert: string; zusatz?: string };

// „Bad Salzdetfurth · Niedersachsen“
const teile = (w: Treffer | null | undefined) => String(w?.zusatz ?? "").split(" · ").map((t) => t.trim());
const kern = (t: string) => t.toLowerCase().split(/[\s(,/]/)[0];

/**
 * Die Stadt eines Halts aus /editor/werte (`zusatz` beginnt mit ihr: „Bad Salzdetfurth · …“), aber nur, wenn der
 * Name sie nicht schon nennt. Heißen in der Liste (alle) zwei Städte gleich oder fast gleich („Frankfurt“ und „Frankfurt am
 * Main“, zweimal „Neustadt“), steht bei ihren Halten immer die Stadt und das Land.
 */
export function ortZusatz(w: Treffer | null | undefined, alle: Treffer[] = []) {
  const [stadt, land = ""] = teile(w);
  if (!stadt) return "";
  if (alle.some((x) => { const [s, l = ""] = teile(x); return kern(stadt).length >= 4 && kern(s) === kern(stadt) && (s !== stadt || l !== land); })) return [stadt, land !== stadt && land].filter(Boolean).join(", ");
  const name = String(w!.wert ?? "").toLowerCase();
  // „Frankfurt (Main) Hbf“ nennt „Frankfurt am Main“ schon: es genügt das erste Wort der Stadt
  return name.includes(stadt.toLowerCase()) || (kern(stadt).length >= 4 && name.includes(kern(stadt))) ? "" : stadt;
}

/** „Koeln“ → „Köln“, „Muenchen“ → „München“. Ein u nach a, e oder q bleibt („Neuenkirchen“, „Bauer“). */
export const mitUmlauten = (t: string) => t.replace(/ae|oe|(?<![aeqAEQ])ue/gi, (x) => {
  const u = ({ a: "ä", o: "ö", u: "ü" } as Record<string, string>)[x[0].toLowerCase()];
  return x[0] === x[0].toUpperCase() ? u.toUpperCase() : u;
});
