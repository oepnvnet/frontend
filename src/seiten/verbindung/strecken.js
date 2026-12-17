// Meine Strecken: gemerkte Fragen der Reiseseite, nur in diesem Browser (localStorage „strecken“), ohne Konto.
// Eine Strecke ist eine Frage wie in der Adresse: { von, nach, tage, vonH, bisH }.

export const SCHLUESSEL = "strecken";
/** So viele Strecken lassen sich merken. */
export const HOECHSTENS = 8;

const gleich = (a, b) => a.von === b.von && a.nach === b.nach && a.tage === b.tage && a.vonH === b.vonH && a.bisH === b.bisH;
const gueltig = (s) => s && typeof s.von === "string" && typeof s.nach === "string" && s.von && s.nach &&
  typeof s.tage === "string" && Number.isInteger(s.vonH) && Number.isInteger(s.bisH);

/** Die gemerkten Strecken; leer, wenn der Browser nichts hat oder nichts erlaubt. speicher: für Tests. */
export function lies(speicher = globalThis.localStorage) {
  try {
    const l = JSON.parse(speicher?.getItem(SCHLUESSEL) ?? "[]");
    return Array.isArray(l) ? l.filter(gueltig).slice(0, HOECHSTENS) : [];
  } catch {
    return [];
  }
}

function schreib(liste, speicher) {
  try {
    speicher.setItem(SCHLUESSEL, JSON.stringify(liste));
    return "";
  } catch {
    return "Dein Browser erlaubt hier kein Speichern, etwa in einem privaten Fenster.";
  }
}

export const gemerkt = (f, speicher = globalThis.localStorage) => lies(speicher).some((s) => gleich(s, f));

/** Merkt eine Strecke (die neueste zuerst). Liefert "" oder den Satz, warum es nicht ging. */
export function merke(f, speicher = globalThis.localStorage) {
  const l = lies(speicher);
  if (l.some((s) => gleich(s, f))) return "";
  if (l.length >= HOECHSTENS) return `Du kannst dir höchstens ${HOECHSTENS} Strecken merken. Entfern erst eine.`;
  const { von, nach, tage, vonH, bisH } = f;
  return schreib([{ von, nach, tage, vonH, bisH }, ...l], speicher);
}

/** Vergisst eine Strecke. */
export const vergiss = (f, speicher = globalThis.localStorage) => schreib(lies(speicher).filter((s) => !gleich(s, f)), speicher);
