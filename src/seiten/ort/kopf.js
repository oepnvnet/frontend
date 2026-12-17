// Der Kopf der Ortsseite: Satz über den Tag, die 24 Stunden und welche Stunden die Tafel zuerst zeigt.
// Grundlage ist die Antwort von POST /erkunden/abfrage mit dem Ort als Filter.

import { prozent, stufeVonZehn } from "@oepnvnet/style";
import { tagImSatz, vonZehn, zahl } from "../../lib/zeit.js";

/** Gattungen, die auf Gleisen der Bahn fahren: nur dann gibt es Bahnsteige, Aufzüge zum Gleis und Anschlüsse. */
const BAHN = new Set(["ICE", "IC", "EC", "Railjet", "Nachtzug", "FlixTrain", "Fernzug sonstige", "S-Bahn", "RE", "RB", "Regionalzug sonstige"]);

/** So viele Bahnhöfe einer Stadt stehen zur Wahl für die Tafel, die mit den meisten Halten zuerst. */
export const BAHNHOEFE = 8;

/**
 * Die Frage an /erkunden/abfrage für einen Ort an einem Tag. art "bahnhof" fragt eine Station, "gemeinde" eine Stadt
 * oder Gemeinde; dann kommen ihre Bahnhöfe mit, damit die Tafel einen davon zeigen kann.
 */
export function ortsfrage(ort, tag, art = "bahnhof") {
  const listen = [{ dimension: "gattung", anzahl: 20, reihenfolge: "meiste" }];
  if (art === "gemeinde") listen.push({ dimension: "bahnhof", anzahl: BAHNHOEFE, reihenfolge: "meiste" });
  return {
    kennzahl: "puenktlichkeit", von: tag, bis: tag, verlauf: true,
    filter: [{ dimension: art, operator: "ist", werte: [ort] }],
    kacheln: ["puenktlichkeit", "ausfall", "mittel"],
    listen,
  };
}

/** Die Bahnhöfe einer Stadt aus der Antwort, die mit den meisten Halten zuerst. */
export const bahnhoefe = (d) =>
  (d?.listen?.find((l) => l.dimension === "bahnhof")?.eintraege ?? []).filter((e) => e.halte > 0).sort((a, b) => b.halte - a.halte).map((e) => e.wert);

const HAUPT = /(^|\s)(Hbf|Hauptbahnhof)(\s|$)/;

/**
 * Welcher Bahnhof der Stadt auf der Tafel steht: der aus der Adresse, wenn es ihn gibt, sonst der Hauptbahnhof,
 * sonst der größte. Der größte ist in großen Städten oft ein Knoten der Straßenbahn ohne Züge.
 */
export const tafelHalt = (liste, gewuenscht) =>
  liste.includes(gewuenscht) ? gewuenscht : liste.find((b) => HAUPT.test(b)) ?? liste[0] ?? "";

const kachel = (d, k) => d?.kacheln?.find((x) => x.kennzahl === k)?.wert ?? null;

/** Der Tag im Satz, klein geschrieben, wie er mitten im Satz steht: „gestern“, „am 3. Dezember“. */
export const tagMitten = (tag, jetzt) => {
  const t = tagImSatz(tag, jetzt);
  return t.charAt(0).toLowerCase() + t.slice(1);
};

/**
 * Liest die Antwort: ob es Daten gibt, die Überschrift in drei Teilen (die Zahl wird farbig gesetzt),
 * ein Satz zur Echtzeit und ob am Ort Züge halten.
 */
export function kopf(d, ort, tag, jetzt = new Date()) {
  const anteil = kachel(d, "puenktlichkeit");
  if (!d || !d.halte || anteil == null) return { leer: true };
  const n = vonZehn(anteil);
  const ausfall = kachel(d, "ausfall");
  const mittel = kachel(d, "mittel");
  // Der Satz unter der Überschrift, in Stücken [Text, fett]. Fehlt vielen Halten die Echtzeit, sagt er, worauf sich die Zahl stützt.
  const satz = d.mit_echtzeit < 0.9 * d.halte
    ? [[zahl(d.mit_echtzeit), true], [` von ${zahl(d.halte)} Halten hatten Echtzeit, nur sie zählen.`]]
    : [[zahl(d.mit_echtzeit), true], [` Halte hatten Echtzeit.`]];
  if (mittel != null) satz.push([" Im Mittel kamen Bus und Bahn "], [`${zahl(mittel, 1)} Minuten`, true], [" später an."]);
  if (ausfall >= 0.5) satz.push([" "], [prozent(ausfall, 1), true], [" der Halte fielen aus."]);
  const gattungen = d.listen?.find((l) => l.dimension === "gattung")?.eintraege ?? [];
  return {
    leer: false,
    vorne: `${ort}: ${tagMitten(tag, jetzt)} waren `,
    zahl: `${n} von 10`,
    hinten: " Halten pünktlich.",
    von: n,
    stufe: stufeVonZehn(n),
    satz,
    bahn: gattungen.some((g) => BAHN.has(g.wert) && g.halte > 0),
    strasse: gattungen.some((g) => !BAHN.has(g.wert) && g.halte > 0),
  };
}

/**
 * Die 24 Stunden für den Tagesverlauf: anteil in Prozent, last (0 bis 1) nach der Zahl der Halte.
 * Stunden ohne Halte mit Echtzeit sind `leer` und tragen keinen Anteil.
 */
export function stunden(verlauf = []) {
  const je = Array.from({ length: 24 }, () => null);
  for (const v of verlauf) {
    const h = Number(v.wert.slice(11, 13));
    if (h >= 0 && h < 24 && v.kennzahl != null && v.mit_echtzeit > 0) je[h] = v;
  }
  const meiste = Math.max(1, ...je.map((v) => v?.halte ?? 0));
  return je.map((v) => (v ? { anteil: v.kennzahl, last: v.halte / meiste, halte: v.halte, leer: false } : { anteil: 0, last: 0, halte: 0, leer: true }));
}

/**
 * Mit welcher Stunde die Tafel beginnt (sie zeigt drei): aus der Adresse, wenn dort eine passende steht.
 * Sonst heute die drei Stunden bis jetzt, an anderen Tagen die drei zähesten Stunden mit nennenswertem Verkehr.
 */
export function ersteStunde(frage, werte, { heute = false, stundeJetzt = 12 } = {}) {
  const s = frage?.stunde;
  if (/^\d{1,2}$/.test(s ?? "") && Number(s) <= 21) return Number(s);
  if (heute) return Math.max(0, Math.min(21, stundeJetzt - 2));
  const meiste = Math.max(0, ...werte.map((w) => w.halte));
  const genug = (h) => !werte[h].leer && werte[h].halte >= meiste / 4;
  let beste = null;
  for (let h = 0; h <= 21; h++) {
    if (![h, h + 1, h + 2].every(genug)) continue;
    const drei = [h, h + 1, h + 2].map((i) => werte[i]);
    const mittel = drei.reduce((s, w) => s + w.anteil * w.halte, 0) / drei.reduce((s, w) => s + w.halte, 0);
    if (beste == null || mittel < beste.mittel) beste = { h, mittel };
  }
  return beste?.h ?? 7;
}

/** Die Stunde des Tages jetzt in Deutschland. */
export const stundeInDeutschland = (jetzt = new Date()) =>
  Number(new Intl.DateTimeFormat("de-DE", { timeZone: "Europe/Berlin", hour: "numeric", hourCycle: "h23" })
    .formatToParts(jetzt).find((t) => t.type === "hour").value);
