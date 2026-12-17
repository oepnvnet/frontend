// Die Frage der Reiseseite steht in der Adresse: /verbindung?von=Köln Hbf&nach=Koblenz Hbf&tage=samstag&ab=17&bis=20.
// Vorgaben (werktags, 6 bis 9 Uhr) stehen nicht darin. GET /reise/zeiten nennt die Stunden von_h und bis_h.

/** Welche Tage gerechnet werden; Feiertage zählen nach ihrem Wochentag. */
export const TAGESARTEN = [
  { wert: "werktag", name: "Werktags" },
  { wert: "samstag", name: "Samstags" },
  { wert: "sonntag", name: "Sonntags" },
  { wert: "alle", name: "An allen Tagen" },
];

/** So viele Stunden umfasst ein Zeitfenster der Auswahl. Mehr Stunden heißen mehr Rechnung auf dem Server. */
export const FENSTER = 3;

const VORGABE = { tage: "werktag", vonH: 6, bisH: 9 };

const stunde = (s) => (/^\d{1,2}$/.test(s ?? "") ? Number(s) : null);

/** Liest die Frage aus der Adresse: { von, nach, tage, vonH, bisH }. Fehlendes oder Unsinniges ersetzt die Vorgabe. */
export function leseFrage(q = {}) {
  const tage = TAGESARTEN.some((t) => t.wert === q.tage) ? q.tage : VORGABE.tage;
  let vonH = stunde(q.ab), bisH = stunde(q.bis);
  if (vonH == null || bisH == null || vonH > 23 || bisH > 24 || vonH >= bisH) ({ vonH, bisH } = VORGABE);
  return { von: (q.von ?? "").trim(), nach: (q.nach ?? "").trim(), tage, vonH, bisH };
}

/** Ob die Adresse eine Frage enthält, die die Seite gleich rechnet. */
export const gestellt = (f) => Boolean(f.von && f.nach);

/** Was hinter dem Fragezeichen steht; pfad() in weg.svelte.js lässt die Vorgaben weg. */
export const adresse = (f) => ({ von: f.von, nach: f.nach, tage: f.tage, ab: String(f.vonH), bis: String(f.bisH) });

/** Die Parameter für GET /reise/zeiten. */
export const serverFrage = (f) => ({ von: f.von, nach: f.nach, tage: f.tage, von_h: String(f.vonH), bis_h: String(f.bisH) });

/** Die Zeitfenster der Auswahl: je volle Stunde eines über FENSTER Stunden, dazu ein anderes, das in der Adresse steht. */
export function fenster(vonH, bisH) {
  const liste = [];
  for (let h = 0; h + FENSTER <= 24; h++) liste.push({ wert: `${h}-${h + FENSTER}`, name: `${h} bis ${h + FENSTER} Uhr` });
  if (bisH - vonH !== FENSTER) {
    liste.push({ wert: `${vonH}-${bisH}`, name: `${vonH} bis ${bisH} Uhr` });
    const zahlen = (o) => o.wert.split("-").map(Number);
    liste.sort((a, b) => zahlen(a)[0] - zahlen(b)[0] || zahlen(a)[1] - zahlen(b)[1]);
  }
  return liste;
}

/** Ein Satz, wenn die Eingabe so nicht gefragt werden kann, sonst "". */
export function pruefe(von, nach) {
  if (!von.trim() && !nach.trim()) return "Start und Ziel eintragen, etwa Köln Hbf und Koblenz Hbf.";
  if (!von.trim()) return "Den Start eintragen, etwa Köln Hbf.";
  if (!nach.trim()) return "Das Ziel eintragen, etwa Koblenz Hbf.";
  if (von.trim().toLowerCase() === nach.trim().toLowerCase()) return "Start und Ziel sind gleich. Ein anderes Ziel wählen.";
  return "";
}
