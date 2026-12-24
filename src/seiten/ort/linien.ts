// Die Linien an einem Halt: POST /erkunden/verbindungen mit dem Halt als Bedingung. Jede Linie führt zu ihrer Seite.

import { prozent, stufe } from "@oepnvnet/style";
import { pfad } from "../../lib/weg.svelte.ts";
import { linienName } from "../linie/linie.ts";
import type { Listenzeile, Verbindungslinie } from "../../lib/antworten.ts";
import type { Zeile } from "../../lib/typen.ts";

/** Unter so vielen Halten mit Echtzeit sagt die Pünktlichkeit einer Linie an einem Halt nichts. */
export const MIN_ECHTZEIT = 5;

/** Die Frage an /erkunden/verbindungen für einen Halt an einem Tag; mit `dimension` die an /erkunden/linien. */
export const linienfrage = (halt: string, tag: string, dimension?: string) => ({ von: tag, bis: tag, toleranz_min: 5, filter: [{ dimension: "bahnhof", operator: "ist", werte: [halt] }],
  ...(dimension ? { dimension } : {}) });

/** Unter so vielen Halten mit Echtzeit wird eine Linie nicht als schlechteste in der Überschrift genannt. */
export const MIN_SCHLAGZEILE = 10;

/**
 * Die Linien für die Balkenliste: { zeilen, satz }. Linien mit genug Meldungen stehen nach Pünktlichkeit geordnet
 * (unpünktlichste oben, passend zur Überschrift); Linien mit weniger als MIN_ECHTZEIT Meldungen stehen ohne Balken am
 * Ende. Linien ohne Fahrt an dem Tag fehlen. Tragen zwei Linien denselben kurzen Namen, steht ihr Betreiber dabei.
 */
export function linienAmHalt(v: { linien: Verbindungslinie[] } | null | undefined, z?: { zeilen: Listenzeile[] } | null) {
  const echt = new Map((z?.zeilen ?? []).map((x) => [x.wert, x]));
  const mit = (v?.linien ?? []).filter((l) => l.fahrten > 0);
  const kurz = mit.map((l) => linienName(l.linie));
  const doppelt = new Set(kurz.filter((k, i) => kurz.findIndex((x) => x.kurz === k.kurz) !== i).map((k) => k.kurz));
  const meldungen = (l: Verbindungslinie) => echt.get(l.linie)?.mit_echtzeit ?? (z ? 0 : MIN_ECHTZEIT);
  const genug = (l: Verbindungslinie): l is Verbindungslinie & { puenktlichkeit: number } => l.puenktlichkeit != null && meldungen(l) >= MIN_ECHTZEIT;
  const zeilen = mit.map((l, i): Zeile => ({
    name: doppelt.has(kurz[i].kurz) && kurz[i].betreiber ? `${kurz[i].kurz} (${kurz[i].betreiber})` : kurz[i].kurz,
    ...(genug(l) ? { wert: l.puenktlichkeit, text: prozent(l.puenktlichkeit), stufe: stufe(l.puenktlichkeit) } : { wert: 0, text: "zu wenig Daten" }),
    href: pfad("linie", l.linie),
  }));
  // Nach Pünktlichkeit geordnet (unpünktlichste zuerst); Linien mit zu wenig Daten am Ende
  zeilen.sort((a, b) => (a.stufe ? 0 : 1) - (b.stufe ? 0 : 1) || (a.stufe ? a.wert - b.wert : 0) || a.name.localeCompare(b.name, "de"));
  if (!zeilen.length) return { zeilen, satz: "" };
  const fuerSatz = mit.filter(genug).filter((l) => !z || meldungen(l) >= MIN_SCHLAGZEILE);
  const schlecht = (fuerSatz.length ? fuerSatz : mit.filter(genug)).sort((a, b) => a.puenktlichkeit - b.puenktlichkeit)[0];
  const satz = schlecht && zeilen.length > 2 && schlecht.puenktlichkeit < 90 && (!z || meldungen(schlecht) >= MIN_SCHLAGZEILE)
    ? `Am wenigsten pünktlich war ${linienName(schlecht.linie).kurz} mit ${prozent(schlecht.puenktlichkeit)}.`
    : "";
  return { zeilen, satz };
}

/** Die Adresse des Atom-Feeds mit den Meldungen zu Aufzügen und Rolltreppen eines Bahnhofs. */
export const feedAdresse = (bahnhof: string) => "/muster/anlagen/meldungen?" + new URLSearchParams({ bahnhof, format: "atom" });
