// Aufzüge und Rolltreppen in ganz Deutschland aus GET /muster/anlagen/uebersicht: was gerade steht und seit wann, wie
// lange ein Ausfall dauert und an welchen Bahnhöfen am meisten ausfällt. Jeder Bahnhof führt zu seiner Seite.

import { pfad } from "../../lib/weg.svelte.js";
import { zahl } from "../../lib/zeit.js";

/** Wie lange etwas schon dauert: „seit 25 Minuten“, „seit 5 Stunden“, „seit 3 Tagen“. */
export function seit(stunden) {
  if (stunden < 1) return `seit ${Math.max(1, Math.round(stunden * 60))} Minuten`;
  if (stunden < 48) { const h = Math.round(stunden); return h === 1 ? "seit einer Stunde" : `seit ${zahl(h)} Stunden`; }
  return `seit ${zahl(Math.floor(stunden / 24))} Tagen`;
}

/** Eine Dauer in Worten: „25 Minuten“, „1,6 Stunden“, „4 Stunden“. */
export function dauer(stunden) {
  if (stunden < 1) return `${Math.max(1, Math.round(stunden * 60))} Minuten`;
  return `${zahl(stunden, stunden < 10 && stunden % 1 >= 0.05 ? 1 : 0)} Stunden`.replace(/^1 Stunden$/, "eine Stunde");
}

const undListe = (teile) => (teile.length < 2 ? teile.join("") : `${teile.slice(0, -1).join(", ")} und ${teile.at(-1)}`);

const STUFEN = { 1: "unter einer Stunde", 6: "1 bis 6 Stunden", 24: "6 bis 24 Stunden", 72: "1 bis 3 Tage" };

/**
 * Was die Seite sagt: { kopf, satz, dauer (wie lange das Stehende schon steht, in Stufen), jetzt (Bahnhöfe, an denen gerade
 * am meisten steht), bahnhoefe (die mit den meisten Ausfällen seit Beginn der Aufzeichnung) }, alles für Balkenlisten.
 * null, wenn die Antwort keine Anlagen kennt.
 */
export function uebersicht(d) {
  const typen = (d?.typen ?? []).filter((t) => t.gesamt > 0);
  if (!typen.length) return null;
  const kopf = `Gerade ${typen.reduce((s, t) => s + t.aus, 0) === 1 ? "steht" : "stehen"} ` +
    undListe(typen.map((t) => `${zahl(t.aus)} von ${zahl(t.gesamt)} ${t.mehrzahl === "Aufzüge" ? "Aufzügen" : t.mehrzahl}`)) + " still.";
  const satz = [];
  if (d.dauer_mitte_h != null) {
    // dauer_mitte_h ist der Median: die Hälfte der Ausfälle war danach vorbei
    satz.push(`Die Hälfte der Ausfälle war nach ${dauer(d.dauer_mitte_h)} vorbei`);
    if (d.dauer_dreiviertel_h != null) satz[0] += `, jeder vierte dauerte länger als ${dauer(d.dauer_dreiviertel_h)}`;
    satz[0] += ".";
  }
  if (d.neu_stunden && d.neu != null) satz.push(`In den letzten ${zahl(d.neu_stunden)} Stunden fielen ${zahl(d.neu)} aus, ${zahl(d.behoben ?? 0)} liefen wieder.`);
  // Die Überschrift sagt, dass es Aufzüge und Rolltreppen sind; die Zeile nennt nur, wie viele
  const anlagen = (n) => zahl(n);
  const dauerStufen = (d.seit_stufen ?? []).filter((x) => x.anzahl > 0)
    .map((x) => ({ name: STUFEN[x.bis_h] ?? "länger", wert: x.anzahl, text: anlagen(x.anzahl) }));
  const je = new Map();
  for (const a of d.aus ?? []) je.set(a.bahnhof, (je.get(a.bahnhof) ?? 0) + 1);
  const jetzt = [...je].map(([b, n]) => ({ name: b, wert: n, text: anlagen(n), href: pfad("ort", b) }));
  const bahnhoefe = (d.bahnhoefe ?? []).map((b) => ({ name: b.bahnhof, wert: b.ausfaelle, text: `${zahl(b.ausfaelle)} Ausfälle`, href: pfad("ort", b.bahnhof) }));
  return { kopf, satz: satz.join(" "), dauer: dauerStufen, jetzt, bahnhoefe };
}
