// Die Frage der Reiseseite steht in der Adresse: /verbindung?von=Köln Hbf&nach=Koblenz Hbf&tage=samstag&ab=17&bis=20.
// Vorgaben (werktags, 6 bis 9 Uhr) stehen nicht darin. GET /reise/zeiten nennt die Stunden von_h und bis_h.

import type { Tagesart } from "../../lib/antworten.ts";
import { einer, type Frage } from "../../lib/weg.svelte.ts";

/** Eine Frage der Reiseseite; vonH und bisH: Stunden der Abfahrt. */
export interface Reisefrage { von: string; nach: string; tage: Tagesart; vonH: number; bisH: number }

/** Welche Tage gerechnet werden; Feiertage zählen nach ihrem Wochentag. */
export const TAGESARTEN: { wert: Tagesart; name: string }[] = [
  { wert: "werktag", name: "Werktags" },
  { wert: "samstag", name: "Samstags" },
  { wert: "sonntag", name: "Sonntags" },
  { wert: "alle", name: "An allen Tagen" },
];

const VORGABE = { tage: "werktag", vonH: 6, bisH: 9 } as const;

const stunde = (s: string | undefined) => (/^\d{1,2}$/.test(s ?? "") ? Number(s) : null);

/** Liest die Frage aus der Adresse: { von, nach, tage, vonH, bisH }. Fehlendes oder Unsinniges ersetzt die Vorgabe. */
export function leseFrage(q: Frage = {}): Reisefrage {
  const tage = TAGESARTEN.find((t) => t.wert === einer(q.tage))?.wert ?? VORGABE.tage;
  let vonH = stunde(einer(q.ab)), bisH = stunde(einer(q.bis));
  if (vonH == null || bisH == null || vonH > 23 || bisH > 24 || vonH >= bisH) ({ vonH, bisH } = VORGABE);
  return { von: (einer(q.von) ?? "").trim(), nach: (einer(q.nach) ?? "").trim(), tage, vonH, bisH };
}

/** Die Strecke, deren Antwort die Seite zeigt, bevor jemand fragt: werktags von 6 bis 9 Uhr. */
export const BEISPIEL: Readonly<Reisefrage> = Object.freeze({ von: "Köln Hbf", nach: "Koblenz Hbf", tage: "werktag", vonH: 6, bisH: 9 });

/** Ob die Adresse eine Frage enthält, die die Seite gleich rechnet. */
export const gestellt = (f: Reisefrage) => Boolean(f.von && f.nach);

/** Was hinter dem Fragezeichen steht; pfad() in weg.svelte.ts lässt die Vorgaben weg. */
export const adresse = (f: Reisefrage) => ({ von: f.von, nach: f.nach, tage: f.tage, ab: String(f.vonH), bis: String(f.bisH) });

/**
 * Ein Ort, wie der Server ihn versteht. Mit Komma hält er jeden Text für eine Adresse, auch den Halt „Düren, Bf“ (server #138);
 * ohne Ziffer ist es aber kaum eine, dann fällt das Komma weg.
 */
export const ortFuerServer = (ort: string) => (/\d/.test(ort) ? ort : ort.replace(/\s*,\s*/g, " "));

/** Die Parameter für GET /reise/zeiten. */
export const serverFrage = (f: Reisefrage) => ({ von: ortFuerServer(f.von), nach: ortFuerServer(f.nach), tage: f.tage, von_h: String(f.vonH), bis_h: String(f.bisH) });

/** Die Meldungen je Feld nach „Prüfen“: { von, nach }, leer, wenn das Feld passt. */
export function pruefeFelder(von: string, nach: string) {
  const v = von.trim(), n = nach.trim();
  return {
    von: v ? "" : "Trag ein, wo du losfährst, etwa Köln Hbf.",
    nach: !n ? "Trag dein Ziel ein, etwa Koblenz Hbf." : v && v.toLowerCase() === n.toLowerCase() ? "Start und Ziel sind gleich. Wähl ein anderes Ziel." : "",
  };
}
