// Was neben einem Treffer der Ortssuche steht.

/**
 * Die Stadt eines Halts aus /editor/werte (`zusatz` beginnt mit ihr: „Bad Salzdetfurth · …“), aber nur, wenn der
 * Name sie nicht schon nennt. Sonst nichts: ein Treffer ist eine Zeile.
 */
export function ortZusatz(w: { wert: string; zusatz?: string } | null | undefined) {
  const stadt = String(w?.zusatz ?? "").split(" · ")[0].trim();
  if (!stadt) return "";
  const name = String(w!.wert ?? "").toLowerCase();
  // „Frankfurt (Main) Hbf“ nennt „Frankfurt am Main“ schon: es genügt das erste Wort der Stadt
  const kern = stadt.toLowerCase().split(/[\s(,]/)[0];
  return name.includes(stadt.toLowerCase()) || (kern.length >= 4 && name.includes(kern)) ? "" : stadt;
}
