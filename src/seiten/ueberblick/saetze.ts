// Die Sätze des Überblicks. Jede Überschrift sagt, was die Daten des Tages zeigen.

import { stufe, stufeVonZehn } from "@oepnvnet/style";
import { tag, vonZehn, zahl } from "../../lib/zeit.ts";
import { ortGlaubhaft, type Stundenwert } from "./auswertung.ts";
import type { Stufe } from "@oepnvnet/style";

/** „3. Dezember“, aus einem anderen Jahr „3. Dezember 2025“. `mitJahr` erzwingt das Jahr. */
export function tagLang(t: string, { jetzt = new Date(), mitJahr = false } = {}) {
  const jahr = mitJahr || t.slice(0, 4) !== tag(0, jetzt).slice(0, 4);
  return new Date(t + "T12:00:00Z").toLocaleDateString("de-DE", { day: "numeric", month: "long", year: jahr ? "numeric" : undefined, timeZone: "UTC" });
}

/**
 * Die Aussage über den Tag in drei Teilen, damit die Zahl ihre Farbe bekommt:
 * „Gestern waren Bus und Bahn in Deutschland bei | 9 von 10 | Halten pünktlich.“ `von` ist die Zahl für die zehn Punkte.
 */
export function satzTag(anteil: number, tagImSatz: string, { heute = false } = {}): { vor: string; zahl: string; nach: string; stufe: Stufe; von: number } {
  const von = vonZehn(anteil);
  const vor = `${tagImSatz} waren Bus und Bahn in Deutschland${heute ? " bisher" : ""} bei`;
  if (von >= 10) return { vor, zahl: "fast allen", nach: "Halten pünktlich.", stufe: "gut", von: 10 };
  if (von <= 0) return { vor, zahl: "weniger als 1 von 10", nach: "Halten pünktlich.", stufe: "schlecht", von: 0 };
  return { vor, zahl: `${von} von 10`, nach: "Halten pünktlich.", stufe: stufeVonZehn(von), von };
}

/** Die mittlere Verspätung im Satz: { vor, fett, nach }; null, wenn sie fehlt. */
export function satzMittel(mittel: number | null | undefined) {
  if (mittel == null || !Number.isFinite(mittel)) return null;
  const vor = "Im Schnitt kamen sie";
  if (Math.abs(mittel) < 0.05) return { vor, fett: "pünktlich", nach: "an." };
  return { vor, fett: `${zahl(Math.abs(mittel), 1)} Minuten`, nach: mittel > 0 ? "später als geplant." : "früher als geplant." };
}

// Stunden mit weniger Halten als dieser Anteil der vollsten Stunde zählen nicht für die Aussage (meist die Nacht)
const VOLL_GENUG = 0.15;
// Liegen die Stunden höchstens so viele Prozentpunkte auseinander, lief der Tag gleichmäßig
const GLEICHMAESSIG = 4;

const TAGESZEITEN: [ab: number, wort: string][] = [
  [0, "In der Nacht"], [5, "Am Morgen"], [9, "Am Vormittag"], [12, "Am Mittag"],
  [14, "Am Nachmittag"], [18, "Am Abend"], [22, "Am späten Abend"],
];
const tageszeit = (h: number) => TAGESZEITEN.findLast(([ab]) => h >= ab)![1];

type Stunde = Pick<Stundenwert, "stunde" | "anteil" | "halte">;

/**
 * Die Aussage über den Lauf des Tages aus den Stunden des Tagesverlaufs ({ stunde, anteil, halte }).
 * Gesucht wird die schlechteste Stunde und die Senke um sie: angrenzende Stunden, die näher an ihr liegen als am Wert
 * des ganzen Tages. Die Senke bekommt den Namen der Tageszeit, in der die meisten ihrer Stunden liegen.
 */
export function satzVerlauf(werte: Stunde[], tagAnteil: number, { heute = false, fenster = false } = {}) {
  if (!werte.length) return "";
  const voll = Math.max(...werte.map((w) => w.halte));
  const zaehlt = (w: Stunde | undefined): w is Stunde => !!w && w.halte >= VOLL_GENUG * voll;
  const viele = werte.filter(zaehlt);
  if (viele.length < 3) return `${heute ? "Bisher gibt es" : "Es gibt"} Daten bis ${werte.at(-1)!.stunde + 1} Uhr`;

  const schlechteste = viele.reduce((a, b) => (b.anteil < a.anteil ? b : a));
  const beste = viele.reduce((a, b) => (b.anteil > a.anteil ? b : a));
  if (beste.anteil - schlechteste.anteil < GLEICHMAESSIG) {
    const wann = heute ? "Bisher" : fenster ? "In den letzten 24 Stunden" : "Den ganzen Tag";
    return `${wann} waren Bus und Bahn jede Stunde etwa gleich pünktlich`;
  }

  const grenze = (tagAnteil + schlechteste.anteil) / 2;
  const inSenke = (w: Stunde | undefined) => zaehlt(w) && w.anteil < grenze;
  const nachStunde = new Map(werte.map((w) => [w.stunde, w]));
  let ab = schlechteste.stunde, bis = schlechteste.stunde;
  while (inSenke(nachStunde.get(ab - 1))) ab--;
  while (inSenke(nachStunde.get(bis + 1))) bis++;

  const zaehler = new Map<string, number>();
  for (let h = ab; h <= bis; h++) zaehler.set(tageszeit(h), (zaehler.get(tageszeit(h)) ?? 0) + 1);
  const meiste = Math.max(...zaehler.values());
  const eigene = tageszeit(schlechteste.stunde);
  const zeit = zaehler.get(eigene) === meiste ? eigene : [...zaehler].find(([, n]) => n === meiste)![0];

  const h = schlechteste.stunde;
  if (stufe(schlechteste.anteil) === "gut") return `${zeit} waren Bus und Bahn etwas weniger pünktlich, um ${h} Uhr am wenigsten`;
  if (stufe(schlechteste.anteil) === "zaeh") return `${zeit} kamen Bus und Bahn öfter zu spät, um ${h} Uhr am häufigsten`;
  return `${zeit} kamen viele Busse und Bahnen zu spät, um ${h} Uhr die meisten`;
}

// So viele Prozentpunkte unter der Mitte der Orte muss der schlechteste liegen, damit die Aussage ihn nennt
const AUSREISSER = 5;

/**
 * Die Aussage über die Orte ({ name, anteil }): über welcher Marke die meisten liegen und, wenn einer weit
 * darunter liegt, welcher.
 */
export function satzOrte(orte: { name: string; anteil: number }[], { heute = false } = {}) {
  if (orte.length < 3) return "";
  const verb = heute ? "waren bisher" : "waren";
  const mehrAlsHalb = (n: number) => n > orte.length / 2;
  const schwelle = [95, 90, 85, 80].find((t) => mehrAlsHalb(orte.filter((o) => o.anteil > t).length));

  let satz: string;
  if (schwelle) satz = `In den meisten großen Orten ${verb} über ${schwelle} Prozent pünktlich`;
  else if (mehrAlsHalb(orte.filter((o) => o.anteil < 80).length)) satz = `In den meisten großen Orten ${verb} unter 80 Prozent pünktlich`;
  else satz = `In den großen Orten ${verb} um 80 Prozent pünktlich`;

  const glaubhaft = orte.filter((o) => ortGlaubhaft(o, orte));
  const quelle = glaubhaft.length >= 3 ? glaubhaft : orte;
  const sortiert = quelle.map((o) => o.anteil).sort((a, b) => a - b);
  const mitte = sortiert.length % 2 ? sortiert[(sortiert.length - 1) / 2] : (sortiert[sortiert.length / 2 - 1] + sortiert[sortiert.length / 2]) / 2;
  const schlechtester = quelle.reduce((a, b) => (b.anteil < a.anteil ? b : a));
  if (schlechtester.anteil < mitte - AUSREISSER) satz += `, in ${schlechtester.name} nur ${zahl(schlechtester.anteil)} Prozent`;
  return satz;
}

/** Wenn der Tag keine Halte mit Echtzeit hat: { titel, text }. `beginn`: erster Tag der Aufzeichnung, wenn bekannt. */
export function satzLeer(t: string, { jetzt = new Date(), beginn = null }: { jetzt?: Date; beginn?: string | null } = {}) {
  if (t === tag(0, jetzt)) return { titel: "Für heute gibt es noch keine Daten.", text: "" };
  const text = beginn && t < beginn ? `oepnv.net sammelt erst seit dem ${tagLang(beginn, { jetzt, mitJahr: true })}.` : "";
  return { titel: `Für den ${tagLang(t, { jetzt })} gibt es keine Daten.`, text };
}
