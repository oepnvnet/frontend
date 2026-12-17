// Die Rechnung hinter „Wann fahre ich am besten los?“: GET /reise/zeiten mit fortschritt=1.
// Der Server rechnet unabhängig von der Verbindung und antwortet in kurzen Abschnitten. Jeder Abschnitt ist NDJSON:
// je Schritt eine Zeile {"schritt", "anteil", "tag", "tag_anteil", "tage"}, zuletzt {"ergebnis": …}, {"fehler": …}
// oder {"weiter": n, "auftrag": id}; dann fragt die Seite mit ab=n und auftrag=id weiter.

import { hole } from "../../lib/daten.js";

const VERSUCHE = 3;
const PAUSE_MS = 1500;

const fehler = (satz, nochmal = true) => Object.assign(new Error(satz), { nochmal });

function warte(ms, signal) {
  return new Promise((ok, nein) => {
    if (signal?.aborted) return nein(new DOMException("Abgebrochen", "AbortError"));
    const uhr = setTimeout(ok, ms);
    signal?.addEventListener("abort", () => { clearTimeout(uhr); nein(new DOMException("Abgebrochen", "AbortError")); }, { once: true });
  });
}

// hole() liefert NDJSON als Text; besteht ein Abschnitt aus einer Zeile, ist er schon gelesen
function zeilen(antwort) {
  if (typeof antwort !== "string") return antwort == null ? [] : [antwort];
  return antwort.split("\n").map((z) => z.trim()).filter(Boolean).map((z) => {
    try { return JSON.parse(z); } catch { throw fehler("Die Antwort des Servers kam unvollständig an. Erneut versuchen; fertige Tage kommen dann aus dem Zwischenspeicher."); }
  });
}

/**
 * Fragt, bis das Ergebnis da ist, und gibt es zurück. param: { von, nach, von_h, bis_h, tage }.
 * melde(schritt) erfährt jeden Schritt für die Anzeige. signal bricht ab. Reißt die Verbindung oder antwortet ein Proxy
 * mit 502 bis 504, fragt sie nach einer Pause bis zu VERSUCHE Mal weiter; die Rechnung läuft auf dem Server weiter.
 * holen und pause sind für Tests austauschbar.
 */
export async function holeReisezeiten(param, { signal, melde = () => {}, holen = hole, pause = warte } = {}) {
  let ab = 0, auftrag = "", fehlversuche = 0;
  for (;;) {
    const q = new URLSearchParams({ ...param, fortschritt: "1", ...(auftrag ? { ab: String(ab), auftrag } : {}) });
    let antwort;
    try {
      antwort = await holen("/reise/zeiten?" + q, undefined, { signal });
    } catch (e) {
      if (e.name === "AbortError" || !e.nochmal || ++fehlversuche > VERSUCHE) throw e;
      await pause(PAUSE_MS, signal);
      continue;
    }
    fehlversuche = 0;
    let weiter = null;
    for (const d of zeilen(antwort)) {
      if (d.fehler) throw fehler(d.fehler, d.art !== "eingabe");
      if (d.ergebnis) return d.ergebnis;
      if (d.weiter != null) weiter = d;
      else { melde(d); ab++; }
    }
    if (!weiter) throw fehler("Die Rechnung endete ohne Ergebnis. Erneut versuchen; fertige Tage kommen dann aus dem Zwischenspeicher.");
    ab = weiter.weiter;
    auftrag = weiter.auftrag;
  }
}

/** Wie weit die Rechnung ist: { anteil (0 bis 1, null vor dem ersten Schritt mit Anteil), tage: { Tag: Anteil } }. */
export const anfang = () => ({ anteil: null, tage: {} });

/** Nimmt einen Schritt auf und gibt den neuen Stand zurück. */
export function schreite(stand, s) {
  const tage = { ...stand.tage };
  for (const t of s.tage ?? []) tage[t] ??= 0;
  if (s.tag) tage[s.tag] = Math.max(tage[s.tag] ?? 0, s.tag_anteil ?? 0);
  const anteil = s.anteil > 0 || stand.anteil != null ? Math.max(stand.anteil ?? 0, s.anteil ?? 0) : null;
  return { anteil, tage };
}

/** Wie viele Tage schon gerechnet sind und wie viele es insgesamt werden. */
export const tageStand = (stand) => ({ fertig: Object.values(stand.tage).filter((a) => a >= 1).length, alle: Object.keys(stand.tage).length });
