// Eine Linie über die letzten vier Wochen: POST /erkunden/abfrage mit der Linie als Bedingung (je Tag, je Stunde, je
// Wochentag) und POST /muster/linienverlauf (die Halte je Richtung in ihrer Folge, mit der Verspätung dort).

import { prozent, stufe, stufeVonZehn } from "@oepnvnet/style";
import { pfad } from "../../lib/weg.svelte.js";
import { tag, vonZehn, zahl } from "../../lib/zeit.js";

/** So viele Tage blickt die Seite zurück, bis gestern. */
export const TAGE = 28;

/** Unter so vielen Halten mit Echtzeit gilt eine Stunde, ein Wochentag oder ein Tag als zu dünn für eine Aussage. */
export const MIN_HALTE = 20;

const WOCHENTAGE = ["Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag", "Sonntag"];

/** „RE5 · National Express“ → { kurz: "RE5", betreiber: "National Express" }. */
export function linienName(name) {
  const [kurz, ...rest] = String(name).split(" · ");
  return { kurz, betreiber: rest.join(" · ") };
}

/** Der Zeitraum der Seite: die letzten TAGE Tage bis gestern. */
export const zeitraum = (jetzt = new Date()) => ({ von: tag(-TAGE, jetzt), bis: tag(-1, jetzt) });

/** Die Frage an /erkunden/abfrage: Pünktlichkeit je Tag, je Stunde und je Wochentag. */
export function linienfrage(name, jetzt = new Date()) {
  return {
    kennzahl: "puenktlichkeit", toleranz_min: 5, ...zeitraum(jetzt), verlauf: true,
    filter: [{ dimension: "linie", operator: "ist", werte: [name] }],
    kacheln: ["puenktlichkeit", "mittel", "ausfall", "halte"],
    listen: [{ dimension: "stunde", anzahl: 24, reihenfolge: "meiste" }, { dimension: "wochentag", anzahl: 7, reihenfolge: "meiste" }],
  };
}

const kachel = (d, k) => d?.kacheln?.find((x) => x.kennzahl === k)?.wert ?? null;
const liste = (d, dim) => d?.listen?.find((l) => l.dimension === dim)?.eintraege ?? [];
const genug = (e) => e?.kennzahl != null && (e.mit_echtzeit ?? e.halte ?? 0) >= MIN_HALTE;

/** Alle Tage von von bis bis, als JJJJ-MM-TT. */
function tageVon(von, bis) {
  const aus = [];
  for (let t = Date.parse(von + "T12:00:00Z"); t <= Date.parse(bis + "T12:00:00Z"); t += 864e5) aus.push(new Date(t).toISOString().slice(0, 10));
  return aus;
}

/**
 * Was die Seite über die Linie sagt: { leer } ohne Halte mit Echtzeit, sonst
 * { kopf, satz, tage (für Verlauf, jeder Tag führt nach Erkunden), stunden (24 Werte für Tagesverlauf), wochentage
 * (für Balkenliste), wann (Satz zu Stunden und Wochentagen) }.
 */
export function linieAuswerten(d, name, jetzt = new Date()) {
  const anteil = kachel(d, "puenktlichkeit");
  if (!d?.halte || anteil == null) return { leer: true };
  const n = vonZehn(anteil);
  const { kurz } = linienName(name);
  const { von, bis } = { von: d.von ?? zeitraum(jetzt).von, bis: d.bis ?? zeitraum(jetzt).bis };
  const je = new Map((d.verlauf ?? []).map((v) => [String(v.wert).slice(0, 10), v]));
  const tage = tageVon(von, bis).map((t) => {
    const v = je.get(t);
    return { zeit: t, wert: v?.mit_echtzeit > 0 ? v.kennzahl : null, blass: v ? !genug(v) : false, href: pfad("erkunden", { von: t, bis: t, linie: name }) };
  });
  const gefahren = tage.filter((t) => t.wert != null);

  const satz = [];
  const mittel = kachel(d, "mittel"), ausfall = kachel(d, "ausfall");
  if (mittel != null) satz.push(["Im Schnitt kam sie "], [`${zahl(mittel, 1)} Minuten`, true], [" später als geplant."]);
  if (ausfall >= 0.5) satz.push([satz.length ? " " : ""], [`${zahl(ausfall, 1)} von 100`, true], [" Halten fielen aus."]);
  const grundlage = `An ${zahl(gefahren.length)} von ${zahl(tage.length)} Tagen wurden für die Linie tatsächliche Zeiten gemeldet. Tage mit weniger als ${MIN_HALTE} gemeldeten Halten sind blass: so wenige sagen wenig.`;

  const stunden = Array.from({ length: 24 }, () => null);
  for (const e of liste(d, "stunde")) {
    const h = parseInt(e.wert, 10);
    if (h >= 0 && h < 24 && genug(e)) stunden[h] = { anteil: e.kennzahl };
  }
  const nachTag = new Map(liste(d, "wochentag").filter(genug).map((e) => [e.wert, e.kennzahl]));
  const wochentage = WOCHENTAGE.filter((w) => nachTag.has(w))
    .map((w) => ({ name: w, wert: nachTag.get(w), text: prozent(nachTag.get(w)), stufe: stufe(nachTag.get(w)), href: pfad("erkunden", { von, bis, linie: name, wochentag: w }) }));

  return {
    leer: false,
    kopf: { vorne: `${kurz} war in den letzten vier Wochen bei `, zahl: `${n} von 10`, hinten: " Halten pünktlich.", stufe: stufeVonZehn(n), von: n },
    satz, grundlage, tage, stunden, wochentage, wann: wannSatz(stunden, wochentage),
  };
}

/** Der Satz zu Tageszeit und Wochentag: wann die Linie am meisten hakt. "" ohne genug Daten. */
export function wannSatz(stunden, wochentage) {
  const teile = [];
  // Drei Stunden am Stück, damit eine einzelne dünne Stunde nicht den Ausschlag gibt
  let schlecht = null, gut = null;
  for (let h = 0; h + 2 < 24; h++) {
    const w = stunden.slice(h, h + 3);
    if (w.some((x) => x == null)) continue;
    const m = (w[0].anteil + w[1].anteil + w[2].anteil) / 3;
    if (!schlecht || m < schlecht.m) schlecht = { h, m };
    if (!gut || m > gut.m) gut = { h, m };
  }
  if (schlecht && gut && gut.m - schlecht.m >= 3) teile.push(`Am unpünktlichsten ist sie zwischen ${schlecht.h} und ${schlecht.h + 3} Uhr, am pünktlichsten zwischen ${gut.h} und ${gut.h + 3} Uhr.`);
  if (wochentage.length >= 5) {
    const s = [...wochentage].sort((a, b) => a.wert - b.wert);
    const s_ = (t) => `${t.name.toLowerCase()}s`;
    if (s.at(-1).wert - s[0].wert >= 3) teile.push(`${s_(s[0])[0].toUpperCase()}${s_(s[0]).slice(1)} ist sie am unpünktlichsten, ${s_(s.at(-1))} am pünktlichsten.`);
  }
  return teile.join(" ");
}

const plus = (m) => `${m < 0 ? "−" : "+"}${zahl(Math.abs(m), 1)} min`;

/**
 * Die Richtungen aus /muster/linienverlauf: [{ ziel, fahrten, halte, bis, satz }]. halte für die Balkenliste in der Folge
 * der Strecke: Verspätung im Schnitt an jedem Halt, jeder Halt führt zu seiner Seite. Halte, an denen weniger als ein
 * Fünftel der Fahrten mit Echtzeit hielt (Verstärker, Umleitungen), bleiben grau und zählen weder für den Satz noch für
 * das Ende der Balken (bis). satz: wo am meisten Verspätung dazukommt.
 */
export function richtungen(v) {
  return (v?.richtungen ?? []).filter((r) => r.halte?.length > 1).map((r) => {
    const grenze = Math.max(3, (r.fahrten ?? 0) / 5);
    const sicher = (h) => h.mittel != null && (h.mit_echtzeit ?? h.halte ?? grenze) >= grenze;
    const halte = r.halte.map((h) => ({
      name: h.bahnhof, wert: h.mittel ?? 0, text: h.mittel == null ? "ohne Echtzeit" : plus(h.mittel),
      stufe: h.puenktlich == null || !sicher(h) ? undefined : stufe(h.puenktlich), href: pfad("ort", h.bahnhof),
    }));
    const mit = r.halte.filter(sicher);
    let mehr = null, weniger = null;
    for (let i = 1; i < mit.length; i++) {
      const d = mit[i].mittel - mit[i - 1].mittel;
      if (!mehr || d > mehr.d) mehr = { d, von: mit[i - 1].bahnhof, nach: mit[i].bahnhof };
      if (!weniger || d < weniger.d) weniger = { d, von: mit[i - 1].bahnhof, nach: mit[i].bahnhof };
    }
    const satz = [];
    if (mehr && mehr.d > 0.2) satz.push(["Am meisten Verspätung kommt zwischen "], [mehr.von, true], [" und "], [mehr.nach, true], [` dazu (${plus(mehr.d)}).`]);
    else satz.push(["Unterwegs kommt kaum Verspätung dazu."]);
    if (weniger && weniger.d < -0.2) satz.push([` Zwischen ${weniger.von} und ${weniger.nach} holt sie ${zahl(-weniger.d, 1)} Minuten auf.`]);
    return { ziel: r.ziel, fahrten: r.fahrten, halte, bis: Math.max(1, ...mit.map((h) => h.mittel)), satz };
  });
}
