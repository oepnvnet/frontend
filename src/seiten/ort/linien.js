// Die Linien an einem Halt: POST /erkunden/verbindungen mit dem Halt als Bedingung. Jede Linie führt zu ihrer Seite.

import { prozent, stufe } from "@oepnvnet/style";
import { pfad } from "../../lib/weg.svelte.js";
import { zahl } from "../../lib/zeit.js";
import { linienName } from "../linie/linie.js";

/** Unter so vielen Halten mit Echtzeit sagt die Pünktlichkeit einer Linie an einem Halt nichts. */
export const MIN_ECHTZEIT = 5;

/** Die Frage an /erkunden/verbindungen für einen Halt an einem Tag; mit `dimension` die an /erkunden/linien. */
export const linienfrage = (halt, tag, dimension) => ({ von: tag, bis: tag, toleranz_min: 5, filter: [{ dimension: "bahnhof", operator: "ist", werte: [halt] }],
  ...(dimension ? { dimension } : {}) });

/**
 * Die Linien für die Balkenliste: { zeilen, satz }. v: Antwort von /erkunden/verbindungen (ihre Folge gilt: Züge vor Bus
 * und Tram, darin die mit den meisten Fahrten zuerst). z: Antwort von /erkunden/linien mit der Zahl der Halte mit
 * Echtzeit; eine Linie mit weniger als MIN_ECHTZEIT davon steht ohne Balken am Ende. Linien ohne Fahrt an dem Tag fehlen.
 * Tragen zwei Linien denselben kurzen Namen, steht ihr Betreiber dabei.
 */
export function linienAmHalt(v, z) {
  const echt = new Map((z?.zeilen ?? []).map((x) => [x.wert, x]));
  const mit = (v?.linien ?? []).filter((l) => l.fahrten > 0);
  const kurz = mit.map((l) => linienName(l.linie));
  const doppelt = new Set(kurz.filter((k, i) => kurz.findIndex((x) => x.kurz === k.kurz) !== i).map((k) => k.kurz));
  const genug = (l) => l.puenktlichkeit != null && (echt.get(l.linie)?.mit_echtzeit ?? (z ? 0 : MIN_ECHTZEIT)) >= MIN_ECHTZEIT;
  const zeilen = mit.map((l, i) => ({
    name: doppelt.has(kurz[i].kurz) && kurz[i].betreiber ? `${kurz[i].kurz} (${kurz[i].betreiber})` : kurz[i].kurz,
    ...(genug(l) ? { wert: l.puenktlichkeit, text: prozent(l.puenktlichkeit), stufe: stufe(l.puenktlichkeit) } : { wert: 0, text: "kaum Echtzeit" }),
    href: pfad("linie", l.linie),
  }));
  // Linien mit genug Echtzeit zuerst, in der Folge des Servers; die übrigen danach
  zeilen.sort((a, b) => (a.stufe ? 0 : 1) - (b.stufe ? 0 : 1));
  if (!zeilen.length) return { zeilen, satz: "" };
  const schlecht = mit.filter(genug).sort((a, b) => a.puenktlichkeit - b.puenktlichkeit)[0];
  const satz = `${zeilen.length === 1 ? "Eine Linie hielt" : `${zahl(zeilen.length)} Linien hielten`} hier, Züge zuerst.` +
    (schlecht && zeilen.length > 2 && schlecht.puenktlichkeit < 90 ? ` Am wenigsten pünktlich war ${linienName(schlecht.linie).kurz} mit ${prozent(schlecht.puenktlichkeit)}.` : "");
  return { zeilen, satz };
}

/** Die Adresse des Atom-Feeds mit den Meldungen zu Aufzügen und Rolltreppen eines Bahnhofs. */
export const feedAdresse = (bahnhof) => "/muster/anlagen/meldungen?" + new URLSearchParams({ bahnhof, format: "atom" });
