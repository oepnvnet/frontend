// Was der Fuß über die Aufzeichnung sagt, aus der Antwort von /start/zahlen.

import type { Startzahlen } from "./antworten.ts";

/**
 * aufzeichnung(antwort, vergangenS) → { seit, eintraege, jeSekunde, halte } oder null,
 * wenn die Antwort keine Zahlen trägt. vergangenS: Sekunden seit dem Empfang der Antwort; die Einträge
 * zählen ab dem Stand des Servers (alter_s) mit seiner Rate weiter.
 */
export function aufzeichnung(antwort: Startzahlen | null | undefined, vergangenS = 0) {
  if (!antwort || !(antwort.zeilen_gesamt > 0)) return null;
  const rate = Math.max(0, antwort.zeilen_je_s ?? 0);
  const ab = antwort.aufzeichnung_ab ? new Date(antwort.aufzeichnung_ab) : null;
  return {
    seit: ab && !Number.isNaN(ab.getTime())
      ? ab.toLocaleDateString("de-DE", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Berlin" }) : "",
    eintraege: Math.floor(antwort.zeilen_gesamt + rate * (Math.max(0, antwort.alter_s ?? 0) + Math.max(0, vergangenS))),
    jeSekunde: Math.round(rate),
    // Halte von Bus und Bahn, die aufgezeichnet sind (eine Zeile je Halt einer Fahrt)
    halte: antwort.tabellen?.find((t) => t.name === "ankunft")?.zeilen ?? 0,
  };
}

/**
 * Ob jemand anderes diese Software betreibt: dann verlangt ihre Lizenz den Hinweis „Betrieben mit oepnv.net“. Auf
 * oepnv.net und seinen Unteradressen nicht, und auch nicht auf dem eigenen Rechner beim Entwickeln (localhost), damit
 * Bilder von dort aussehen wie die Seite.
 */
export const fremdBetrieben = (host: string | null | undefined) => !/(^|\.)oepnv\.net$|^localhost$|^127\.0\.0\.1$|^\[::1\]$/.test(host ?? "");

/** Der Code auf GitHub, der eine Verweis im Fuß. */
export const CODE = "https://github.com/oepnvnet";

/**
 * Wohin „Code auf GitHub“ führt. Auf oepnv.net zu allen Projekten auf GitHub. Wer die Software selbst betreibt, muss
 * nach der AGPL (Abschnitt 13) den Code seiner laufenden Version anbieten: dann führt derselbe Verweis dorthin, wie
 * der Server ihn in index.html nennt (meta name="quellcode", Einstellung editor.quellcode_url).
 */
export function codeAdresse(host: string | null | undefined, gesetzt: string | null | undefined) {
  return fremdBetrieben(host) && /^https?:\/\//.test(gesetzt ?? "") ? gesetzt! : CODE;
}
