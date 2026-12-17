// Die Frage der Reiseseite steht in der Adresse: /verbindung?von=Köln Hbf&nach=Koblenz Hbf&tage=samstag&ab=17&bis=20.
// Vorgaben (werktags, 6 bis 9 Uhr) stehen nicht darin. GET /reise/zeiten nennt die Stunden von_h und bis_h.

/** Welche Tage gerechnet werden; Feiertage zählen nach ihrem Wochentag. */
export const TAGESARTEN = [
  { wert: "werktag", name: "Werktags" },
  { wert: "samstag", name: "Samstags" },
  { wert: "sonntag", name: "Sonntags" },
  { wert: "alle", name: "An allen Tagen" },
];

const VORGABE = { tage: "werktag", vonH: 6, bisH: 9 };

const stunde = (s) => (/^\d{1,2}$/.test(s ?? "") ? Number(s) : null);

/** Liest die Frage aus der Adresse: { von, nach, tage, vonH, bisH }. Fehlendes oder Unsinniges ersetzt die Vorgabe. */
export function leseFrage(q = {}) {
  const tage = TAGESARTEN.some((t) => t.wert === q.tage) ? q.tage : VORGABE.tage;
  let vonH = stunde(q.ab), bisH = stunde(q.bis);
  if (vonH == null || bisH == null || vonH > 23 || bisH > 24 || vonH >= bisH) ({ vonH, bisH } = VORGABE);
  return { von: (q.von ?? "").trim(), nach: (q.nach ?? "").trim(), tage, vonH, bisH };
}

/** Die Strecke, deren Antwort die Seite zeigt, bevor jemand fragt: werktags von 6 bis 9 Uhr. */
export const BEISPIEL = Object.freeze({ von: "Köln Hbf", nach: "Koblenz Hbf", tage: "werktag", vonH: 6, bisH: 9 });

/** Ob die Adresse eine Frage enthält, die die Seite gleich rechnet. */
export const gestellt = (f) => Boolean(f.von && f.nach);

/** Was hinter dem Fragezeichen steht; pfad() in weg.svelte.js lässt die Vorgaben weg. */
export const adresse = (f) => ({ von: f.von, nach: f.nach, tage: f.tage, ab: String(f.vonH), bis: String(f.bisH) });

/** Die Parameter für GET /reise/zeiten. */
export const serverFrage = (f) => ({ von: f.von, nach: f.nach, tage: f.tage, von_h: String(f.vonH), bis_h: String(f.bisH) });

/** Die Meldungen je Feld nach „Prüfen“: { von, nach }, leer, wenn das Feld passt. */
export function pruefeFelder(von, nach) {
  const v = von.trim(), n = nach.trim();
  return {
    von: v ? "" : "Trag ein, wo du losfährst, etwa Köln Hbf.",
    nach: !n ? "Trag dein Ziel ein, etwa Koblenz Hbf." : v && v.toLowerCase() === n.toLowerCase() ? "Start und Ziel sind gleich. Wähl ein anderes Ziel." : "",
  };
}
