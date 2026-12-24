// Die Woche Stunde für Stunde aus GET /muster/zusammenhang?tag= (Feld `woche`): eine Linie für Montag bis
// Donnerstag, eine für Freitag und eine für das Wochenende.

import { pfad } from "../../lib/weg.svelte.ts";
import { mittel, paar, zeitraum } from "./text.ts";
import { MIN_JE_TAG, wochentag } from "./wochentage.ts";
import type { Wochenzelle } from "../../lib/antworten.ts";

/** Die Linien: welche Wochentage (1 Montag … 7 Sonntag) zusammen eine bilden. */
export const LINIEN = [
  { name: "Montag bis Donnerstag", tage: [1, 2, 3, 4] },
  { name: "Freitag", tage: [5] },
  { name: "Wochenende", tage: [6, 7] },
];

const WOCHENTAGE = ["Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag", "Sonntag"];

/** Wohin eine Linie führt: Erkunden mit ihren Wochentagen über den Zeitraum von bis bis. */
export function linienZiel(name: string, von: string, bis: string) {
  const l = LINIEN.find((x) => x.name === name);
  return l ? pfad("erkunden", { von, bis, wochentag: l.tage.map((t) => WOCHENTAGE[t - 1]) }) : "";
}

/** Ein Teil der Woche: je Stunde der pünktliche Anteil. */
export interface Wochenlinie { name: string; werte: { stunde: number; anteil: number; halte: number }[] }

/**
 * Je Linie die Stunden: [{ name, werte: [{ stunde, anteil, halte }] }], anteil gewogen mit den Halten der Wochentage.
 * Stunden, die der Server wegen zu weniger Halte weglässt, fehlen auch hier. tage: die Tage mit gemeldeten Zeiten; eine
 * Linie, von der es weniger als MIN_JE_TAG Tage gibt, fehlt: ein einzelner Freitag sagt nichts über Freitage.
 */
export function linien(woche: Wochenzelle[] = [], tage: { tag: string }[] | null = null): Wochenlinie[] {
  const wieOft = (l: (typeof LINIEN)[number]) => (tage ? tage.filter((t) => l.tage.includes(wochentag(t.tag) + 1)).length : MIN_JE_TAG);
  return LINIEN.filter((l) => wieOft(l) >= MIN_JE_TAG).map((l) => {
    const werte: Wochenlinie["werte"] = [];
    for (let h = 0; h < 24; h++) {
      const zellen = woche.filter((z): z is Wochenzelle & { puenktlich: number } => z.stunde === h && l.tage.includes(z.wochentag) && z.puenktlich != null);
      if (!zellen.length) continue;
      werte.push({ stunde: h, anteil: mittel(zellen, "puenktlich", "halte")!, halte: zellen.reduce((s, z) => s + z.halte, 0) });
    }
    return { name: l.name, werte };
  });
}

// Stunden mit weniger Halten als dieser Anteil der vollsten Stunde zählen nicht für die Aussage (meist die Nacht)
const VOLL_GENUG = 0.15;

/** Die schlechteste Stunde einer Linie unter denen mit genug Halten, oder null. */
export function tiefste(linie: Pick<Wochenlinie, "werte">) {
  const voll = Math.max(0, ...linie.werte.map((w) => w.halte));
  const viele = linie.werte.filter((w) => w.halte >= VOLL_GENUG * voll);
  return viele.length ? viele.reduce((a, b) => (b.anteil < a.anteil ? b : a)) : null;
}

/** Liegt die schlechteste Stunde am Freitag mindestens so viele Stunden früher, sagt die Überschrift es. */
export const FRUEHER = 2;

/** Überschrift und Satz: { titel, satz }; Freitag und Wochenende nur, wenn es sie gibt. null ohne Montag bis Donnerstag. */
export function satzStunden(liste: Wochenlinie[], von: string, bis: string, jetzt = new Date()) {
  const [werktag, freitag, wochenende] = LINIEN.map((l) => liste.find((x) => x.name === l.name));
  const w = werktag && tiefste(werktag), f = freitag && tiefste(freitag);
  if (!w) return null;
  let titel = `Werktags waren Bus und Bahn um ${w.stunde} Uhr am unpünktlichsten`;
  if (f && f.stunde <= w.stunde - FRUEHER) titel += `, freitags schon um ${f.stunde} Uhr`;
  const gleich = wochenende?.werte.find((x) => x.stunde === w.stunde);
  let satz = `${zeitraum(von, bis, jetzt)} waren montags bis donnerstags zwischen ${w.stunde} und ${w.stunde + 1} Uhr`;
  if (gleich) {
    const [a, b] = paar(w.anteil, gleich.anteil);
    satz += ` nur ${a} Prozent der Halte pünktlich, am Wochenende zur selben Zeit ${b}.`;
  } else {
    satz += ` nur ${paar(w.anteil, w.anteil)[0]} Prozent der Halte pünktlich.`;
  }
  return { titel, satz };
}

// Schätzung der Textbreite für Poppins in 13 px und Höhe einer Zeile
const ZEICHEN = 7.4;
const HOEHE = 16;
const ABSTAND = 6;
// Mehr Abstand als so viele Pixel macht eine Lage nicht besser
const GENUG = 40;

/** Ränder der Zeichenfläche in Pixeln. */
export interface Rahmen { links: number; rechts: number; oben: number; unten: number }
/** Ein Kasten: linke obere Ecke, Breite und Höhe. */
export interface Kasten { x: number; y: number; b: number; h: number }

/**
 * Wo der Name jeder Linie steht: über oder unter ihr, an der Stunde, an der sie am weitesten von den anderen Linien
 * entfernt ist, und so, dass sich keine Namen überdecken. x(stunde) und y(anteil) rechnen in Pixel um;
 * rahmen: { links, rechts, oben, unten }. Ergebnis je Linie { name, tx, ty } (Mitte und Grundlinie des Texts) oder null.
 */
export function beschrifteLinien(liste: Wochenlinie[], x: (stunde: number) => number, y: (anteil: number) => number, rahmen: Rahmen): ({ name: string; tx: number; ty: number } | null)[] {
  const punkte = liste.map((l) => new Map(l.werte.map((w) => [w.stunde, y(w.anteil)])));
  const belegt: Kasten[] = [];
  // Die Linie läuft zwischen den Stunden schräg; der Name hält deshalb Abstand bis zur nächsten Stunde links und rechts
  const stunde = Math.abs(x(1) - x(0));
  return liste.map((l, i) => {
    const b = l.name.length * ZEICHEN;
    const tief = tiefste(l)?.stunde ?? 12;
    let beste: { wert: [number, number]; kasten: Kasten } | null = null;
    for (const w of l.werte) {
      const mitte = x(w.stunde);
      if (mitte - b / 2 < rahmen.links || mitte + b / 2 > rahmen.rechts) continue;
      const gedeckt = l.werte.filter((v) => Math.abs(x(v.stunde) - mitte) <= b / 2 + stunde).map((v) => v.stunde);
      const eigene = gedeckt.map((h) => punkte[i].get(h)!);
      for (const seite of ["oben", "unten"]) {
        const oben = seite === "oben" ? Math.min(...eigene) - ABSTAND - HOEHE : Math.max(...eigene) + ABSTAND;
        const kasten = { x: mitte - b / 2, y: oben, b, h: HOEHE };
        if (kasten.y < rahmen.oben || kasten.y + HOEHE > rahmen.unten) continue;
        if (belegt.some((k) => k.x < kasten.x + kasten.b && kasten.x < k.x + k.b && k.y < kasten.y + HOEHE && kasten.y < k.y + k.h)) continue;
        // Abstand zur nächsten fremden Linie unter dem Namen
        let frei = GENUG;
        for (let j = 0; j < liste.length; j++) {
          if (j === i) continue;
          for (const h of gedeckt) {
            const yj = punkte[j].get(h);
            if (yj == null) continue;
            frei = Math.min(frei, yj < kasten.y ? kasten.y - yj : yj > kasten.y + HOEHE ? yj - kasten.y - HOEHE : 0);
          }
        }
        if (frei < 4) continue;
        const wert: [number, number] = [frei, -Math.abs(w.stunde - tief)];
        if (!beste || wert[0] > beste.wert[0] || (wert[0] === beste.wert[0] && wert[1] > beste.wert[1])) beste = { wert, kasten };
      }
    }
    if (!beste) return null;
    belegt.push(beste.kasten);
    return { name: l.name, tx: beste.kasten.x + b / 2, ty: beste.kasten.y + 12 };
  });
}
