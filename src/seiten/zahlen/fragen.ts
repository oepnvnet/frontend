// Was die Zahlenseite beim Server fragt. Ein abgeschlossener Tag ändert sich nicht mehr und wird für die Sitzung
// gemerkt (holeEinmal). Für den laufenden Tag teilen sich die Teile der Seite eine Antwort, solange sie frisch ist.

import { hole, holeEinmal, vergissEine } from "../../lib/daten.ts";
import { tag as heute } from "../../lib/zeit.ts";
import type { Adresse, AntwortAuf, Zahlen } from "../../lib/antworten.ts";

/** So lange gilt eine Antwort für den laufenden Tag, in Millisekunden. */
export const FRISCH = 60_000;

const frisch = new Map<string, { zeit: number; antwort: Promise<unknown> }>();

/**
 * Wie `hole`, aber mehrere Fragen nach derselben Adresse innerhalb von FRISCH bekommen dieselbe Antwort.
 * Ein Fehler wird nicht gemerkt. `holen` und `uhr` lassen sich für Tests ersetzen.
 */
export function holeFrisch<A extends Adresse>(adresse: A, { holen = hole, uhr = Date.now }: { holen?: (adresse: A) => Promise<AntwortAuf<A>>; uhr?: () => number } = {}): Promise<AntwortAuf<A>> {
  const jetzt = uhr();
  const alt = frisch.get(adresse);
  if (alt && jetzt - alt.zeit < FRISCH) return alt.antwort as Promise<AntwortAuf<A>>;
  const antwort: Promise<AntwortAuf<A>> = holen(adresse).catch((e) => {
    if (frisch.get(adresse)?.antwort === antwort) frisch.delete(adresse);
    throw e;
  });
  frisch.set(adresse, { zeit: jetzt, antwort });
  return antwort;
}

/** Holt eine Antwort zu einem Tag: für vergangene Tage einmal je Sitzung, für heute höchstens einmal je Minute. */
export function holeTag<A extends Adresse>(adresse: A, t: string): Promise<AntwortAuf<A>> {
  return t === heute(0) ? holeFrisch(adresse) : holeEinmal(adresse);
}

export const holeStand = () => hole("/start/zahlen");
export const holeLive = () => hole("/start/live");
/**
 * Ob die Auskunft die Längen der Fahrten gerade erst rechnet (einige Sekunden nach einem neuen Fahrplan): dann sind die
 * km-Felder aller Gattungen null und laengen_stufen leer. Ein Server ohne Längen (vor 0.10.0) schickt die Felder gar nicht.
 */
export function rechnetNoch(d: Partial<Pick<Zahlen, "gattungen" | "laengen_stufen">> | null | undefined) {
  const g = (d?.gattungen ?? []).filter((x) => x.fahrten > 0);
  return Array.isArray(d?.laengen_stufen) && !d.laengen_stufen.length && g.length > 0 && g.every((x) => "km_geplant" in x && x.km_geplant == null);
}

/** Die Zahlen eines Tages. Rechnet die Auskunft die Längen noch, wird die Antwort nicht gemerkt: die nächste Frage holt sie neu. */
export async function holeZahlen(t: string) {
  const adresse = `/muster/zahlen?tag=${encodeURIComponent(t)}` as const;
  const d = await holeTag(adresse, t);
  if (rechnetNoch(d)) { vergissEine(adresse); frisch.delete(adresse); }
  return d;
}
export const holeZusammenhang = (t: string) => holeTag(`/muster/zusammenhang?tag=${encodeURIComponent(t)}`, t);
export const holePrognosen = (t: string) => holeTag(`/karte/prognosen?tag=${encodeURIComponent(t)}`, t);
