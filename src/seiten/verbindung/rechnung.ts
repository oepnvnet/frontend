// Die Rechnung hinter „Wann fahre ich am besten los?“: GET /reise/zeiten mit fortschritt=1.
// Der Server rechnet unabhängig von der Verbindung und antwortet in kurzen Abschnitten. Jeder Abschnitt ist NDJSON:
// je Schritt eine Zeile {"schritt", "anteil", "tag", "tag_anteil", "tage"}, zuletzt {"ergebnis": …}, {"fehler": …}
// oder {"weiter": n, "auftrag": id}; dann fragt die Seite mit ab=n und auftrag=id weiter.

import { hole, type Holoptionen } from "../../lib/daten.ts";
import type { Reiseschritt, Reisezeile, Reisezeiten } from "../../lib/antworten.ts";
import type { Serverfehler } from "../../lib/typen.ts";

const VERSUCHE = 3;
const PAUSE_MS = 1500;

const fehler = (satz: string, nochmal = true) => Object.assign(new Error(satz), { nochmal });

function warte(ms: number, signal?: AbortSignal) {
  return new Promise<void>((ok, nein) => {
    if (signal?.aborted) return nein(new DOMException("Abgebrochen", "AbortError"));
    const uhr = setTimeout(ok, ms);
    signal?.addEventListener("abort", () => { clearTimeout(uhr); nein(new DOMException("Abgebrochen", "AbortError")); }, { once: true });
  });
}

// hole() liefert NDJSON als Text; besteht ein Abschnitt aus einer Zeile, ist er schon gelesen
function zeilen(antwort: string | Reisezeile | null): Reisezeile[] {
  if (typeof antwort !== "string") return antwort == null ? [] : [antwort];
  return antwort.split("\n").map((z) => z.trim()).filter(Boolean).map((z) => {
    try { return JSON.parse(z); } catch { throw fehler("Die Antwort kam nicht vollständig an. Versuch es noch einmal; was schon gerechnet ist, kommt dann gleich."); }
  });
}

export interface Rechenoptionen {
  signal?: AbortSignal; melde?: (schritt: Reiseschritt) => void; holen?: (adresse: `/reise/zeiten?${string}`, frage?: undefined, optionen?: Holoptionen) => Promise<string | Reisezeile>;
  pause?: (ms: number, signal?: AbortSignal) => Promise<void>;
}

/**
 * Fragt, bis das Ergebnis da ist, und gibt es zurück. param: { von, nach, von_h, bis_h, tage }.
 * melde(schritt) erfährt jeden Schritt für die Anzeige. signal bricht ab. Reißt die Verbindung oder antwortet ein Proxy
 * mit 502 bis 504, fragt sie nach einer Pause bis zu VERSUCHE Mal weiter; die Rechnung läuft auf dem Server weiter.
 * holen und pause sind für Tests austauschbar.
 */
export async function holeReisezeiten(param: Record<string, string>, { signal, melde = () => {}, holen = hole, pause = warte }: Rechenoptionen = {}): Promise<Reisezeiten> {
  let ab = 0, auftrag = "", fehlversuche = 0;
  for (;;) {
    const q = new URLSearchParams({ ...param, fortschritt: "1", ...(auftrag ? { ab: String(ab), auftrag } : {}) });
    let antwort: string | Reisezeile;
    try {
      antwort = await holen(`/reise/zeiten?${q}`, undefined, { signal });
    } catch (e) {
      if ((e as Serverfehler).name === "AbortError" || !(e as Serverfehler).nochmal || ++fehlversuche > VERSUCHE) throw e;
      await pause(PAUSE_MS, signal);
      continue;
    }
    fehlversuche = 0;
    let weiter: { weiter: number; auftrag: string } | null = null;
    for (const d of zeilen(antwort)) {
      if ("fehler" in d) throw fehler(d.fehler, d.art !== "eingabe");
      if ("ergebnis" in d) return d.ergebnis;
      if ("weiter" in d) weiter = d;
      else { melde(d); ab++; }
    }
    if (!weiter) throw fehler("Die Rechnung endete ohne Ergebnis. Versuch es noch einmal; was schon gerechnet ist, kommt dann gleich.");
    ab = weiter.weiter;
    auftrag = weiter.auftrag;
  }
}

const fertige = new Map<string, Reisezeiten>();

/**
 * Wie holeReisezeiten, merkt sich aber das fertige Ergebnis für diese Sitzung. Die Abschnitte dürfen nicht gemerkt
 * werden: Kommt in einem Abschnitt kein Schritt dazu, fragt die Seite dieselbe Adresse noch einmal und braucht eine
 * neue Antwort.
 */
export async function holeReisezeitenEinmal(param: Record<string, string>, optionen?: Rechenoptionen): Promise<Reisezeiten> {
  const schluessel = JSON.stringify(param);
  const gemerkt = fertige.get(schluessel);
  if (gemerkt) return gemerkt;
  const ergebnis = await holeReisezeiten(param, optionen);
  fertige.set(schluessel, ergebnis);
  return ergebnis;
}

export interface Rechenstand { anteil: number | null; tage: Record<string, number> }

/** Wie weit die Rechnung ist: { anteil (0 bis 1, null vor dem ersten Schritt mit Anteil), tage: { Tag: Anteil } }. */
export const anfang = (): Rechenstand => ({ anteil: null, tage: {} });

/** Nimmt einen Schritt auf und gibt den neuen Stand zurück. */
export function schreite(stand: Rechenstand, s: Partial<Reiseschritt>): Rechenstand {
  const tage = { ...stand.tage };
  for (const t of s.tage ?? []) tage[t] ??= 0;
  if (s.tag) tage[s.tag] = Math.max(tage[s.tag] ?? 0, s.tag_anteil ?? 0);
  const anteil = s.anteil! > 0 || stand.anteil != null ? Math.max(stand.anteil ?? 0, s.anteil ?? 0) : null;
  return { anteil, tage };
}

/** Wie viele Tage schon gerechnet sind und wie viele es insgesamt werden. */
export const tageStand = (stand: Rechenstand) => ({ fertig: Object.values(stand.tage).filter((a) => a >= 1).length, alle: Object.keys(stand.tage).length });
