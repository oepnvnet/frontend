// Nur für Tests.

// Feste Wörter („ist“, „Aufzug“) nimmt es als string: in einer Vorgabe ohne eigenen Typ sind sie nichts anderes
type Teil<T> = T extends string ? string : T extends (infer E)[] ? Teil<E>[] : T extends object ? { [K in keyof T]?: Teil<T[K]> } : T;

/** Eine Antwort des Servers, die nur nennt, worauf es im Test ankommt; Namen und Typen der Felder prüft der Compiler. */
export const teilweise = <T>(antwort: NoInfer<Teil<T>>) => antwort as T;

/** Eine Auswertung, die Daten hat; der Test scheitert, wenn sie leer ist. */
export function voll<T extends { leer: boolean }>(x: T): Extract<T, { leer: false }> {
  if (x.leer) throw new Error("Die Auswertung ist leer.");
  return x as Extract<T, { leer: false }>;
}

/** Eine von mehreren Arten; der Test scheitert, wenn es eine andere ist. */
export function vonArt<T extends { art: string }, A extends T["art"]>(x: T | null | undefined, art: A): Extract<T, { art: A }> {
  if (x?.art !== art) throw new Error(`Erwartet war „${art}“, es kam „${x?.art}“.`);
  return x as Extract<T, { art: A }>;
}
