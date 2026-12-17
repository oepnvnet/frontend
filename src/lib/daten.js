// Holt Daten vom Server. Jede Seite ruft `hole` und bekommt die Antwort oder einen Fehler mit einem Satz,
// der sagt, was los ist und was hilft.

/**
 * hole(adresse) liest mit GET, hole(adresse, frage) schickt die Frage als JSON mit POST.
 * Die Antwort ist JSON, bei anderen Formaten (CSV) der Text. `signal` bricht ab, wenn die Seite schon weiter ist.
 * Der Fehler trägt `status` und `nochmal` (true, wenn ein zweiter Versuch gleich helfen kann).
 */
export async function hole(adresse, frage, { signal } = {}) {
  let antwort;
  try {
    antwort = await fetch(adresse, frage === undefined ? { signal }
      : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(frage), signal });
  } catch (e) {
    if (e.name === "AbortError") throw e;
    throw fehler("oepnv.net ist gerade nicht erreichbar. Prüf deine Internetverbindung und lade die Seite neu.", 0, true);
  }
  const text = await antwort.text();
  let daten = null;
  try { daten = JSON.parse(text); } catch { /* CSV oder eine Fehlerseite */ }
  if (!antwort.ok) {
    const lang = [502, 503, 504].includes(antwort.status);
    throw fehler(daten?.fehler || (lang ? "Die Antwort braucht gerade zu lange. Versuch es in einer Minute noch einmal."
      : `oepnv.net hat gerade ein Problem (Fehler ${antwort.status}). Versuch es später noch einmal.`), antwort.status, lang);
  }
  return daten ?? text;
}

function fehler(satz, status, nochmal) {
  return Object.assign(new Error(satz), { status, nochmal });
}

/** Liest CSV mit Kopfzeile in eine Liste aus Objekten. Felder ohne Anführungszeichen, wie der Server sie schreibt. */
export function csv(text) {
  const [kopf, ...zeilen] = String(text).trim().split("\n");
  const namen = kopf.split(",");
  return zeilen.filter(Boolean).map((z) => {
    const f = z.split(",");
    return Object.fromEntries(namen.map((n, i) => [n, f[i]]));
  });
}

const offen = new Map();

/**
 * Wie `hole`, merkt sich aber die Antwort je Frage für diese Sitzung. Für Antworten, die sich am selben Tag
 * nicht ändern (ein abgeschlossener Tag, ein Verzeichnis). Ein Fehler wird nicht gemerkt.
 */
export function holeEinmal(adresse, frage) {
  const schluessel = adresse + "\n" + (frage === undefined ? "" : JSON.stringify(frage));
  if (!offen.has(schluessel)) {
    offen.set(schluessel, hole(adresse, frage).catch((e) => { offen.delete(schluessel); throw e; }));
  }
  return offen.get(schluessel);
}

/** Vergisst alle gemerkten Antworten, etwa zwischen zwei Tests. */
export const vergiss = () => offen.clear();

/** Vergisst die gemerkte Antwort auf eine Frage: die nächste fragt den Server neu. */
export const vergissEine = (adresse, frage) => offen.delete(adresse + "\n" + (frage === undefined ? "" : JSON.stringify(frage)));
