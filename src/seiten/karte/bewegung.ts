// Wo ein Fahrzeug gerade ist, zwischen zwei Antworten des Servers.
//
// Der Server nennt je Fahrzeug die Abschnitte seiner Fahrt, die gerade laufen oder gleich kommen: von welchem Halt zu
// welchem, wann es dort abfährt und ankommt (erwartet, sonst nach Fahrplan) und den Weg dazwischen. Daraus rechnet die
// Seite in jedem Bild die Lage aus: Vor der Abfahrt steht es am Halt, danach fährt es den Weg entlang, langsam
// anfahrend und bremsend, und wartet am nächsten Halt bis zur nächsten Abfahrt.
//
// Der Fortschritt ist eine Zahl: nr + Anteil, nr ist die Nummer des Halts, an dem der Abschnitt beginnt. 12,5 heißt
// "halb zwischen dem 12. und dem 13. Halt". Kommt eine neue Antwort, die das Fahrzeug woanders sieht, springt es nicht:
// Liegt die neue Lage voraus, holt es in AUSGLEICH_MS auf; liegt sie zurück, wartet es, bis die Fahrt es wieder
// einholt. Rückwärts fährt es nie.

import type { Fahrzeugklasse } from "@oepnvnet/style";

/** Ein Weg der Karte: Punkte [x0, y0, x1, y1, …] in Mercator und die Längen bis zu jedem. tempo: Meter und km/h im Wechsel. */
export interface Weg { text: string; punkte: Float64Array; laengen: Float64Array; art: string; tempo: number[] | null; profile?: Map<string, Float32Array | null> }
/** Wann ein Fahrzeug den Abschnitt nr fährt, in Millisekunden; profil entsteht beim ersten Gebrauch aus wegDaten. */
export interface Zeitabschnitt { nr: number; ab: number; an: number; profil?: Float32Array | null; wegDaten?: Pick<Weg, "tempo" | "profile">; klasse?: Fahrzeugklasse }
/** Ein Abschnitt mit seinem Weg. uebergang: der Sprung vom Ende des vorigen Wegs uebergangVon, einmal gerechnet. */
export interface Abschnitt extends Zeitabschnitt {
  weg: ArrayLike<number>; laengen: ArrayLike<number>; uebergang?: { dx: number; dy: number; anteil: number } | null; uebergangVon?: Abschnitt;
}
/** Ein Ort auf einem Weg: x, y, Richtung im Bogenmaß, Index im Weg. */
export type Lage = [x: number, y: number, richtung: number, index: number];

/** So lange holt ein Fahrzeug nach einer neuen Antwort auf, in Millisekunden */
export const AUSGLEICH_MS = 1500;
/** Länger als das ohne Bild (Tab im Hintergrund): Das Fahrzeug steht sofort an der richtigen Stelle */
export const PAUSE_MS = 20000;
/** Anteil der Fahrzeit eines Abschnitts, in dem es anfährt, und ebenso viel zum Bremsen */
const ANFAHREN = 0.18;

/**
 * Anteil des Wegs nach dem Anteil u der Fahrzeit: gleichmäßig beschleunigen, fahren, gleichmäßig bremsen.
 * Für u in [0, 1] steigt er von 0 auf 1 und fällt nie.
 */
export function wegAnteil(u: number) {
  if (u <= 0) return 0;
  if (u >= 1) return 1;
  const a = ANFAHREN, v = 1 / (1 - a);
  if (u < a) return (v * u * u) / (2 * a);
  if (u > 1 - a) return 1 - (v * (1 - u) * (1 - u)) / (2 * a);
  return v * (u - a / 2);
}

/** Anfahren und Bremsen je Klasse in m/s² */
export const BESCHLEUNIGUNG: Record<Fahrzeugklasse, number> = { zug: 0.45, sbahn: 0.9, stadtbahn: 1.2, bus: 1.0, faehre: 0.15, sonst: 1.0 };
/** Stützstellen der Tabelle Zeitanteil → Weganteil */
export const STUETZEN = 256;

/**
 * Wie ein Fahrzeug einen Abschnitt fährt, wenn der Server das Tempo des Wegs nennt (tempo: Meter und km/h im
 * Wechsel, in Fahrtrichtung, mit den Kurven). Schrittweise entlang des Wegs (alle max(10 m, Länge/500)): vorwärts so
 * schnell, wie Anfahren mit a (m/s²) und das Tempo erlauben, rückwärts so, dass es vor langsameren Stücken und am Halt
 * mit a bremst. Die Zeiten der Schritte ergeben die Fahrzeit; die Tabelle nennt für gleich verteilte Anteile der
 * Fahrzeit den Anteil des Wegs.
 *
 * sekunden: die Fahrzeit laut Fahrplan (0: die eigene). Bleibt mehr Zeit als nötig, fährt das Fahrzeug auf den
 * schnellen Stücken langsamer: Eine gemeinsame Höchstgeschwindigkeit (Deckel) sinkt, bis die Fahrt die Zeit füllt;
 * Kurven, Anfahren und Bremsen bleiben, bis der Deckel unter ihre Geschwindigkeit fällt. Reicht die Zeit nicht, fährt
 * es überall im selben Verhältnis schneller.
 * Gibt { tabelle: Float32Array(STUETZEN + 1), sekunden (eigene Fahrzeit ohne Deckel), meter, deckel (m/s, Infinity
 * ohne), gesamt (Fahrzeit mit Deckel) } zurück, null ohne brauchbares Tempo.
 */
export function fahrprofil(tempo: number[] | null | undefined, a = 1, sekunden = 0) {
  if (!tempo || tempo.length < 2 || tempo.length % 2 || !(a > 0)) return null;
  let meter = 0;
  for (let i = 0; i < tempo.length; i += 2) {
    if (!(tempo[i] >= 0) || !(tempo[i + 1] > 0)) return null;
    meter += tempo[i];
  }
  if (!(meter > 0)) return null;
  const n = Math.max(1, Math.ceil(meter / Math.max(10, meter / 500)));
  const dx = meter / n;
  if (puffer.length < 3 * n + 2) puffer = new Float64Array(3 * n + 2);
  const v = puffer.subarray(0, n + 1), zeit = puffer.subarray(n + 1, 2 * n + 2), grenze = puffer.subarray(2 * n + 2, 3 * n + 2);
  // Höchstgeschwindigkeit je Schritt (m/s): das langsamste Stück, das in den Schritt reicht
  let lauf = 0, ende = tempo[0];
  for (let j = 0; j < n; j++) {
    const von = j * dx, bis = von + dx;
    while (ende <= von && lauf + 2 < tempo.length) { lauf += 2; ende += tempo[lauf]; }
    let v = tempo[lauf + 1], k = lauf, e = ende;
    while (e < bis && k + 2 < tempo.length) { k += 2; e += tempo[k]; v = Math.min(v, tempo[k + 1]); }
    grenze[j] = v / 3.6;
  }
  v[0] = 0; v[n] = 0;
  for (let i = 1; i < n; i++) v[i] = Math.min(grenze[i - 1], grenze[i], Math.sqrt(v[i - 1] ** 2 + 2 * a * dx));
  for (let i = n - 1; i > 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[i + 1] ** 2 + 2 * a * dx));
  // Fahrzeit mit Deckel c (m/s), im Schritt gleichmäßig beschleunigt. Ein Deckel unter dem Profil nimmt ihm nichts von
  // Anfahren und Bremsen: Es bleibt fahrbar.
  const dauer = (c: number) => {
    let t = 0;
    for (let i = 0; i < n; i++) {
      const summe = Math.min(v[i], c) + Math.min(v[i + 1], c);
      t += summe > 1e-9 ? (2 * dx) / summe : 2 * Math.sqrt(dx / a);
    }
    return t;
  };
  const eigen = dauer(Infinity);
  let deckel = Infinity;
  if (sekunden > eigen * 1.001) {
    let lo = 0.05, hi = 0;
    for (let i = 0; i <= n; i++) hi = Math.max(hi, v[i]);
    for (let k = 0; k < 40 && hi - lo > 0.001; k++) {
      const c = (lo + hi) / 2;
      if (dauer(c) > sekunden) lo = c; else hi = c;
    }
    deckel = (lo + hi) / 2;
  }
  zeit[0] = 0;
  for (let i = 0; i < n; i++) {
    const summe = Math.min(v[i], deckel) + Math.min(v[i + 1], deckel);
    zeit[i + 1] = zeit[i] + (summe > 1e-9 ? (2 * dx) / summe : 2 * Math.sqrt(dx / a));
  }
  const gesamt = zeit[n];
  const tabelle = new Float32Array(STUETZEN + 1);
  let i = 0;
  for (let k = 1; k < STUETZEN; k++) {
    const t = (k / STUETZEN) * gesamt;
    while (i < n - 1 && zeit[i + 1] < t) i++;
    const d = zeit[i + 1] - zeit[i];
    tabelle[k] = (i + (d > 0 ? (t - zeit[i]) / d : 0)) / n;
  }
  tabelle[STUETZEN] = 1;
  return { tabelle, sekunden: eigen, meter, deckel, gesamt };
}

// Zwischenspeicher für fahrprofil: Geschwindigkeit, Zeit und Grenze je Schritt (wächst bei Bedarf)
let puffer = new Float64Array(3 * 500 + 2);

/**
 * Die Tabelle, nach der ein Fahrzeug der Klasse den Weg w (w.tempo: Meter und km/h im Wechsel) in sekunden fährt,
 * einmal je Weg, Klasse und Fahrzeit (auf die Sekunde) gerechnet und in w.profile gemerkt; null ohne Tempo.
 */
export function profilFuer(w: Pick<Weg, "tempo" | "profile"> | null | undefined, klasse: Fahrzeugklasse, sekunden = 0): Float32Array | null {
  if (!w?.tempo) return null;
  w.profile ??= new Map();
  const s = Math.round(sekunden), schluessel = klasse + "|" + s;
  let p = w.profile.get(schluessel);
  if (p === undefined) {
    p = fahrprofil(w.tempo, BESCHLEUNIGUNG[klasse] ?? BESCHLEUNIGUNG.sonst, s)?.tabelle ?? null;
    w.profile.set(schluessel, p);
  }
  return p;
}

/** Anteil des Wegs nach dem Anteil u der Fahrzeit laut Tabelle (fahrprofil). */
export function profilAnteil(tabelle: ArrayLike<number>, u: number) {
  if (u <= 0) return 0;
  if (u >= 1) return 1;
  const f = u * STUETZEN, k = Math.floor(f);
  return tabelle[k] + (tabelle[k + 1] - tabelle[k]) * (f - k);
}

/**
 * Der Fortschritt nach Fahrplan und Echtzeit zur Zeit t (Millisekunden).
 * abschnitte: nach nr sortiert, je { nr, ab, an } (ab und an in Millisekunden), dazu profil (Tabelle aus fahrprofil,
 * null ohne Tempo) oder wegDaten und klasse, aus denen profilFuer sie beim ersten Gebrauch holt. Ohne Abschnitte: null.
 */
export function sollFortschritt(abschnitte: Zeitabschnitt[], t: number) {
  if (!abschnitte.length) return null;
  const erster = abschnitte[0];
  if (t <= erster.ab) return erster.nr; // steht noch am ersten Halt
  for (let i = 0; i < abschnitte.length; i++) {
    const a = abschnitte[i];
    if (t < a.ab) return a.nr; // wartet am Halt, an dem dieser Abschnitt beginnt
    if (t < a.an) {
      // Die Tabelle entsteht erst, wenn das Fahrzeug den Abschnitt fährt: beim Eintreffen eines Stands wären es sonst
      // Tausende in einem Bild
      if (a.profil === undefined) a.profil = profilFuer(a.wegDaten, a.klasse!, (a.an - a.ab) / 1000);
      const u = (t - a.ab) / (a.an - a.ab);
      return a.nr + (a.profil ? profilAnteil(a.profil, u) : wegAnteil(u));
    }
    const folgender = abschnitte[i + 1];
    if (!folgender || folgender.nr !== a.nr + 1) return a.nr + 1; // am Ziel des Abschnitts, mehr ist nicht bekannt
  }
  return abschnitte.at(-1)!.nr + 1;
}

const sanft = (u: number) => (u <= 0 ? 0 : u >= 1 ? 1 : 1 - (1 - u) ** 3);

/**
 * Hält fest, was ein Fahrzeug zuletzt gezeigt hat, und rechnet daraus die nächste Lage ohne Sprung.
 * zeige(abschnitte, t) gibt den Fortschritt, der zur Zeit t zu zeichnen ist. neueAntwort(abschnitte, t) meldet
 * neue Abschnitte; ab dann gleicht zeige den Unterschied aus.
 */
export class Bewegung {
  gezeigt: number | null = null; // zuletzt gezeigter Fortschritt
  gezeigtUm = -Infinity; // und wann
  ausgleich: { um: number; rest: number } | null = null; // zur Zeit um lag die neue Lage um rest voraus
  halt: number | null = null; // zeigt bis zum Einholen diesen Fortschritt, wenn die neue Lage zurück liegt

  /** Neue Abschnitte sind da. Ab t gleicht das Fahrzeug den Unterschied zu dem aus, was es gerade zeigt. */
  neueAntwort(abschnitte: Zeitabschnitt[], t: number) {
    const soll = sollFortschritt(abschnitte, t);
    this.ausgleich = null;
    this.halt = null;
    if (this.gezeigt == null || soll == null || t - this.gezeigtUm > PAUSE_MS) return;
    const rest = soll - this.gezeigt;
    if (rest > 0) this.ausgleich = { um: t, rest };
    else if (rest < 0) this.halt = this.gezeigt;
  }

  /** Der Fortschritt, der zur Zeit t gezeichnet wird. sanft = false: ohne Ausgleich, in Stufen (weniger Bewegung). */
  zeige(abschnitte: Zeitabschnitt[], t: number, sanftGleiten = true) {
    let s = sollFortschritt(abschnitte, t);
    if (s == null) return this.gezeigt;
    if (t - this.gezeigtUm > PAUSE_MS) { this.ausgleich = null; this.halt = null; }
    else {
      if (this.halt != null) {
        if (s >= this.halt) this.halt = null;
        else s = this.halt;
      }
      if (this.ausgleich && sanftGleiten) {
        const u = (t - this.ausgleich.um) / AUSGLEICH_MS;
        if (u >= 1) this.ausgleich = null;
        else s -= this.ausgleich.rest * (1 - sanft(u));
      }
      if (this.gezeigt != null && s < this.gezeigt && t - this.gezeigtUm <= PAUSE_MS) s = this.gezeigt; // nie rückwärts
    }
    this.gezeigt = s;
    this.gezeigtUm = t;
    return s;
  }
}

/**
 * Ein Weg als Punkte [x0, y0, x1, y1, …] (Mercator, 0 bis 1) mit den aufsummierten Längen bis zu jedem Punkt.
 */
export function vermesse(punkte: ArrayLike<number>) {
  const n = punkte.length / 2;
  const laengen = new Float64Array(Math.max(1, n));
  for (let i = 1; i < n; i++) {
    laengen[i] = laengen[i - 1] + Math.hypot(punkte[2 * i] - punkte[2 * i - 2], punkte[2 * i + 1] - punkte[2 * i - 1]);
  }
  return laengen;
}

/**
 * Der Punkt beim Anteil f (0 bis 1) der Länge eines Wegs, als [x, y, Richtung im Bogenmaß].
 * hinweis: Index, ab dem gesucht wird (das Fahrzeug fährt nur vorwärts, also beginnt die Suche beim letzten Treffer).
 * Gibt zusätzlich den gefundenen Index als vierten Wert zurück.
 */
export function punktAuf(punkte: ArrayLike<number>, laengen: ArrayLike<number>, f: number, hinweis = 0, ziel: Lage = [0, 0, 0, 0]) {
  const n = punkte.length / 2;
  if (n === 1 || laengen[n - 1] === 0) {
    ziel[0] = punkte[0]; ziel[1] = punkte[1]; ziel[2] = 0; ziel[3] = 0;
    return ziel;
  }
  const soll = Math.min(1, Math.max(0, f)) * laengen[n - 1];
  let i = Math.min(Math.max(0, hinweis), n - 2);
  if (laengen[i] > soll) i = 0;
  while (i < n - 2 && laengen[i + 1] < soll) i++;
  const stueck = laengen[i + 1] - laengen[i];
  const u = stueck > 0 ? (soll - laengen[i]) / stueck : 0;
  const dx = punkte[2 * i + 2] - punkte[2 * i], dy = punkte[2 * i + 3] - punkte[2 * i + 1];
  ziel[0] = punkte[2 * i] + dx * u;
  ziel[1] = punkte[2 * i + 1] + dy * u;
  ziel[2] = Math.atan2(dy, dx);
  ziel[3] = i;
  return ziel;
}

/** Auf so vielen Metern geht ein Fahrzeug vom Ende des vorigen Wegs in den nächsten über */
export const UEBERGANG_M = 40;

// Meter je Mercator-Einheit bei y (0 bis 1)
const meterJe = (y: number) => 40075016.686 / Math.cosh(Math.PI * (1 - 2 * y));

/**
 * Wie weit der Anfang des Abschnitts a vom Ende seines Vorgängers v liegt, und auf welchem Anteil von a der Übergang
 * liegt: { dx, dy, anteil } oder null, wenn beide sich treffen. Der Server legt jedes Paar von Halten für sich auf die
 * Straße; am selben Halt enden und beginnen zwei Wege darum oft einige Meter auseinander.
 */
function uebergang(v: Abschnitt, a: Abschnitt) {
  const n = v.weg.length;
  const dx = v.weg[n - 2] - a.weg[0], dy = v.weg[n - 1] - a.weg[1];
  if (Math.abs(dx) + Math.abs(dy) < 1e-10) return null; // unter 4 mm
  const meter = a.laengen[a.laengen.length - 1] * meterJe(a.weg[1]);
  return { dx, dy, anteil: meter > 0 ? Math.min(0.5, UEBERGANG_M / meter) : 0 };
}

/**
 * Wo der Fortschritt s auf den Abschnitten liegt: [x, y, Richtung, Index im Weg]. Liegt s vor dem ersten oder hinter
 * dem letzten bekannten Abschnitt, steht das Fahrzeug an dessen Anfang oder Ende. Beginnt ein Weg nicht genau dort, wo
 * der vorige endet, wartet das Fahrzeug am Ende des vorigen und gleitet auf den ersten UEBERGANG_M Metern in den neuen.
 */
export function ortBei(abschnitte: Abschnitt[], s: number, hinweis = 0, ziel: Lage = [0, 0, 0, 0]) {
  // Der letzte Abschnitt, der bei s schon begonnen hat; liegt s hinter seinem Ende, steht das Fahrzeug dort
  let a = abschnitte[0], v: Abschnitt | null = null;
  for (let i = 0; i < abschnitte.length; i++) {
    if (abschnitte[i].nr > s) break;
    a = abschnitte[i];
    v = i > 0 && abschnitte[i - 1].nr === a.nr - 1 ? abschnitte[i - 1] : null;
  }
  const f = s <= a.nr ? 0 : s >= a.nr + 1 ? 1 : s - a.nr;
  punktAuf(a.weg, a.laengen, f, hinweis, ziel);
  if (v && f < 0.5) {
    if (a.uebergang === undefined || a.uebergangVon !== v) { a.uebergang = uebergang(v, a); a.uebergangVon = v; }
    const u = a.uebergang;
    if (u && f < u.anteil) {
      const t = f / u.anteil, rest = 1 - t * t * (3 - 2 * t);
      ziel[0] += u.dx * rest;
      ziel[1] += u.dy * rest;
    }
  }
  return ziel;
}
