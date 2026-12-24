// Wie die Zahlenseite Tage, Zeiträume und Prozente in Sätze schreibt.

import { tag, zahl } from "../../lib/zeit.ts";
import type { Tageszahlen } from "../../lib/antworten.ts";

/** „6. Oktober“, aus einem anderen Jahr als dem laufenden „6. Oktober 2025“. */
export function datum(t: string, jetzt = new Date()) {
  const mitJahr = t.slice(0, 4) !== tag(0, jetzt).slice(0, 4);
  return new Date(t + "T12:00:00Z").toLocaleDateString("de-DE", { day: "numeric", month: "long", year: mitJahr ? "numeric" : undefined, timeZone: "UTC" });
}

/** Der Tag nach „für“: „heute“, „gestern“ oder „den 3. Dezember“. */
export function fuerTag(t: string, jetzt = new Date()) {
  if (t === tag(0, jetzt)) return "heute";
  if (t === tag(-1, jetzt)) return "gestern";
  return "den " + datum(t, jetzt);
}

/** Der Zeitraum am Satzanfang: „Vom 18. Oktober bis 16. Dezember“. */
export function zeitraum(von: string, bis: string, jetzt = new Date()) {
  return `Vom ${datum(von, jetzt)} bis ${datum(bis, jetzt)}`;
}

/**
 * Zwei Prozente zum Vergleich im Satz, ohne Nachkommastelle; nur wenn beide dann gleich aussähen, mit einer.
 * paar(95.4, 89.2) → ["95", "89"], paar(91.52, 91.2) → ["91,5", "91,2"].
 */
export function paar(a: number, b: number) {
  const stellen = zahl(a, 0) === zahl(b, 0) ? 1 : 0;
  return [zahl(a, stellen), zahl(b, stellen)];
}

/** Gewogenes Mittel: liste aus Objekten, `wert` und `gewicht` sind Feldnamen. Ohne Gewicht null. */
export function mittel<K extends string, G extends string>(liste: (Record<K, number> & Record<G, number>)[], wert: K, gewicht: G) {
  const g = liste.reduce((s, x) => s + x[gewicht], 0);
  return g ? liste.reduce((s, x) => s + x[wert] * x[gewicht], 0) / g : null;
}

/**
 * Die Tage, für die es gemeldete Zeiten gibt, in ihrer Folge. Der Server nennt auch Tage, von denen er nur den Fahrplan
 * kennt oder ein paar Meldungen vom Rand der Aufzeichnung (unter einem Zehntel des vollsten Tages): die zählen nicht.
 */
export function tageMitZeiten(tage: Tageszahlen[] = []): (Tageszahlen & { puenktlichkeit: number })[] {
  const meiste = Math.max(0, ...tage.map((t) => t.mit_echtzeit));
  return tage.filter((t): t is Tageszahlen & { puenktlichkeit: number } => t.puenktlichkeit != null && t.mit_echtzeit > 0 && t.mit_echtzeit >= meiste / 10)
    .sort((a, b) => (a.tag < b.tag ? -1 : 1));
}
