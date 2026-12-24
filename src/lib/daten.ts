// Holt Daten vom Server. Jede Seite ruft `hole` und bekommt die Antwort oder einen Fehler mit einem Satz,
// der sagt, was los ist und was hilft.

import type { Adresse, AntwortAuf, Fehlerantwort } from "./antworten.ts";
import type { Serverfehler } from "./typen.ts";

export interface Holoptionen { signal?: AbortSignal }

/** hole oder holeEinmal, wie die Seiten sie weiterreichen: die Adresse bestimmt den Typ der Antwort. */
export type Holen = <A extends Adresse>(adresse: A, frage?: object, optionen?: Holoptionen) => Promise<AntwortAuf<A>>;

/**
 * hole(adresse) liest mit GET, hole(adresse, frage) schickt die Frage als JSON mit POST.
 * Die Antwort ist JSON, bei anderen Formaten (CSV) der Text. `signal` bricht ab, wenn die Seite schon weiter ist.
 * Der Fehler trägt `status` und `nochmal` (true, wenn ein zweiter Versuch gleich helfen kann).
 */
export async function hole<A extends Adresse>(adresse: A, frage?: object, { signal }: Holoptionen = {}): Promise<AntwortAuf<A>> {
  let antwort: Response;
  try {
    antwort = await fetch(adresse, frage === undefined ? { signal }
      : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(frage), signal });
  } catch (e) {
    if ((e as Error).name === "AbortError") throw e;
    throw fehler("oepnv.net ist gerade nicht erreichbar. Prüf deine Internetverbindung und lade die Seite neu.", 0, true);
  }
  const text = await antwort.text();
  let daten: AntwortAuf<A> | null = null;
  try { daten = JSON.parse(text); } catch { /* CSV oder eine Fehlerseite */ }
  if (!antwort.ok) {
    const lang = [502, 503, 504].includes(antwort.status);
    throw fehler((daten as Fehlerantwort | null)?.fehler || (lang ? "Die Antwort braucht gerade zu lange. Versuch es in einer Minute noch einmal."
      : `oepnv.net hat gerade ein Problem (Fehler ${antwort.status}). Versuch es später noch einmal.`), antwort.status, lang);
  }
  return daten ?? (text as AntwortAuf<A>);
}

function fehler(satz: string, status: number, nochmal: boolean): Serverfehler {
  return Object.assign(new Error(satz), { status, nochmal });
}

/** Liest CSV mit Kopfzeile in eine Liste aus Objekten. Felder ohne Anführungszeichen, wie der Server sie schreibt. */
export function csv(text: string): Record<string, string>[] {
  const [kopf, ...zeilen] = String(text).trim().split("\n");
  const namen = kopf.split(",");
  return zeilen.filter(Boolean).map((z) => {
    const f = z.split(",");
    return Object.fromEntries(namen.map((n, i) => [n, f[i]]));
  });
}

const offen = new Map<string, Promise<unknown>>();

/**
 * Wie `hole`, merkt sich aber die Antwort je Frage für diese Sitzung. Für Antworten, die sich am selben Tag
 * nicht ändern (ein abgeschlossener Tag, ein Verzeichnis). Ein Fehler wird nicht gemerkt, eine abgebrochene Frage auch nicht.
 */
export function holeEinmal<A extends Adresse>(adresse: A, frage?: object, { signal }: Holoptionen = {}): Promise<AntwortAuf<A>> {
  const schluessel = adresse + "\n" + (frage === undefined ? "" : JSON.stringify(frage));
  if (!offen.has(schluessel)) {
    const antwort: Promise<unknown> = hole(adresse, frage, { signal });
    offen.set(schluessel, antwort);
    // Sofort vergessen, nicht erst mit dem Fehler: wer gleich noch einmal fragt, bekäme sonst die abgebrochene Antwort
    const weg = () => { if (offen.get(schluessel) === antwort) offen.delete(schluessel); };
    signal?.addEventListener("abort", weg);
    antwort.then(() => signal?.removeEventListener("abort", weg), weg);
  }
  return offen.get(schluessel) as Promise<AntwortAuf<A>>;
}

/** Vergisst alle gemerkten Antworten, etwa zwischen zwei Tests. */
export const vergiss = () => offen.clear();

/** Vergisst die gemerkte Antwort auf eine Frage: die nächste fragt den Server neu. */
export const vergissEine = (adresse: Adresse, frage?: object) => offen.delete(adresse + "\n" + (frage === undefined ? "" : JSON.stringify(frage)));
