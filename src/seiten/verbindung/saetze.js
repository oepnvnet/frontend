// Die Antwort auf „Wann fahre ich am besten los?“ als Satz, aus den Zeilen von abfahrten().

import { stufe } from "@oepnvnet/style";
import { vonZehn, zahl } from "../../lib/zeit.js";

/** Unter so vielen Tagen nennt die Seite keine beste Abfahrt, sie zeigt nur, wie es lief. */
export const WENIGE_TAGE = 5;

/** Wie die Tage der Tagesart im Satz heißen: Einzahl, Mehrzahl, Mehrzahl im Genitiv („keiner der 13 Werktage“). */
export const TAGE_WORT = {
  werktag: ["Werktag", "Werktagen", "Werktage"],
  samstag: ["Samstag", "Samstagen", "Samstage"],
  sonntag: ["Sonntag", "Sonntagen", "Sonntage"],
  alle: ["Tag", "Tagen", "Tage"],
};

const wort = (tagesart) => TAGE_WORT[tagesart] ?? TAGE_WORT.alle;

/** „An 12 von 13 Werktagen bist du pünktlich in Koblenz Hbf.“, auch „An allen 13 …“ und „An keinem der 3 Sonntage …“. */
export function puenktlichSatz(puenktlich, n, tagesart, nach) {
  const [eins, viele, genitiv] = wort(tagesart);
  const rest = `pünktlich in ${nach}.`;
  if (n === 1) return `Am einzigen ${eins} warst du ${puenktlich ? "" : "nicht "}${rest}`;
  if (puenktlich === n) return `An allen ${n} ${viele} bist du ${rest}`;
  if (puenktlich === 0) return `An keinem der ${n} ${genitiv} bist du ${rest}`;
  return `An ${puenktlich} von ${n} ${viele} bist du ${rest}`;
}

const minuten = (m) => `${zahl(m)} Minuten`;

// Züge, die an weniger als der Hälfte der Tage fuhren, kommen für die beste Abfahrt nicht in Frage
const waehlbar = (zeilen, tage) => {
  const genug = zeilen.filter((z) => z.meist != null && z.n >= Math.ceil(tage / 2));
  return genug.length ? genug : zeilen.filter((z) => z.meist != null);
};

/**
 * Die Antwort in Teilen: { art, teile: [[Text, Stufe oder ""]], beste (Schlüssel der Zeile oder "") }.
 * art: "keine" (keine Verbindung), "wenige" (zu wenige Tage für eine Aussage), "gleich" (alle Abfahrten etwa gleich
 * verlässlich; dann nennt der Satz die schnellste) oder "beste".
 * f: die Frage ({ vonH, bisH }), antwort: die Antwort des Servers, zeilen: aus abfahrten().
 */
export function antwortSatz(zeilen, antwort, f) {
  const tagesart = antwort.tagesart;
  const [eins, , genitiv] = wort(tagesart);
  const nach = antwort.nach?.name ?? "";
  const tage = antwort.tage?.length ?? 0;
  if (!zeilen.length || !zeilen.some((z) => z.meist != null)) {
    const satz = zeilen.length
      ? `Laut Plan gibt es Verbindungen, aber an keinem ${eins} kam eine davon in ${nach} an.`
      : `Zwischen ${f.vonH} und ${f.bisH} Uhr fährt an keinem ${eins} eine Verbindung von ${antwort.von?.name ?? ""} nach ${nach}.`;
    return { art: "keine", teile: [[satz, ""]], beste: "" };
  }
  if (tage < WENIGE_TAGE) {
    const erst = tage === 1 ? `Bisher ist erst ein ${eins} aufgezeichnet.` : `Bisher sind erst ${tage} ${genitiv} aufgezeichnet.`;
    return { art: "wenige", teile: [[`${erst} Das reicht noch nicht, um die beste Abfahrt zu nennen.`, ""]], beste: "" };
  }
  const kandidaten = waehlbar(zeilen, tage);
  const beste = [...kandidaten].sort((a, b) => b.anteil - a.anteil || a.meist - b.meist || a.minute - b.minute)[0];
  const gleich = kandidaten.length > 1 && kandidaten.every((z) => vonZehn(z.anteil * 100) === vonZehn(beste.anteil * 100));
  if (gleich) {
    const schnell = [...kandidaten].sort((a, b) => a.meist - b.meist || b.anteil - a.anteil || a.minute - b.minute)[0];
    return {
      art: "gleich",
      teile: [
        ["Alle Abfahrten sind etwa gleich verlässlich. Am schnellsten bist du um ", ""],
        [schnell.ab, stufe(schnell.anteil * 100)],
        [` mit ${schnell.linie} in ${nach}, meist nach ${minuten(schnell.meist)}.`, ""],
      ],
      beste: schnell.schluessel,
    };
  }
  return {
    art: "beste",
    teile: [
      ["Am verlässlichsten fährst du um ", ""],
      [beste.ab, stufe(beste.anteil * 100)],
      [` los. ${puenktlichSatz(beste.puenktlich, beste.n, tagesart, nach)}`, ""],
    ],
    beste: beste.schluessel,
  };
}

/**
 * „Grundlage sind 13 Werktage vom 30. November bis 16. Dezember, von Köln Hbf nach Koblenz Hauptbahnhof.“
 * Die Namen sind die, die der Server zur Eingabe gefunden hat; so fällt auf, wenn er einen anderen Ort nahm.
 */
export function grundlage(antwort) {
  const tage = antwort.tage ?? [];
  if (!tage.length) return "";
  const [eins, , genitiv] = wort(antwort.tagesart);
  const lang = (t) => new Date(t + "T12:00:00Z").toLocaleDateString("de-DE", { day: "numeric", month: "long", timeZone: "UTC" });
  const strecke = antwort.von?.name && antwort.nach?.name ? `, von ${antwort.von.name} nach ${antwort.nach.name}` : "";
  if (tage.length === 1) return `Grundlage ist ein ${eins}, der ${lang(tage[0])}${strecke}.`;
  return `Grundlage sind ${tage.length} ${genitiv} vom ${lang(tage[0])} bis ${lang(tage.at(-1))}${strecke}.`;
}
