// Mehrere Seiten zugleich prüfen, ohne den Server zu überlasten: Eine Reise rechnet er lange und mit viel Speicher,
// darum läuft davon immer nur eine.

/** So viele Seiten prüft ein Werkzeug zugleich. */
export const BAHNEN = 4;

/** Ruft tu für jede Aufgabe auf, höchstens BAHNEN zugleich, Seiten mit einer Reise nacheinander; Ergebnisse in der Reihenfolge der Aufgaben. */
export async function inBahnen<A, E>(aufgaben: A[], weg: (a: A) => string, tu: (a: A) => Promise<E>): Promise<E[]> {
  const ergebnisse: E[] = new Array(aufgaben.length);
  const reisen = aufgaben.map((_, i) => i).filter((i) => weg(aufgaben[i]).startsWith("/verbindung"));
  const uebrige = aufgaben.map((_, i) => i).filter((i) => !reisen.includes(i));
  const arbeite = async (liste: number[]) => { for (let i = liste.shift(); i !== undefined; i = liste.shift()) ergebnisse[i] = await tu(aufgaben[i]); };
  await Promise.all([arbeite(reisen), ...Array.from({ length: BAHNEN - 1 }, () => arbeite(uebrige))]);
  return ergebnisse;
}
