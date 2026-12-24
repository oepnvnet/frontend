// Alle Fahrzeuge, die die Karte gerade kennt: aus den Kacheln einer Antwort übernommen, in jedem Bild an ihre Lage
// gerechnet. Die Lage steht in Zahlenfeldern, die der Zeichner unverändert an die Grafikkarte gibt.

import { halbmesser, stufeVerspaetung } from "@oepnvnet/style";
import { Bewegung, ortBei, vermesse, type Abschnitt, type Lage, type Weg } from "./bewegung.ts";
import { dekodiere } from "./kacheln.ts";
import { schildText, type Schilder } from "./schilder.ts";
import type { Fahrtstufe, Fahrzeugklasse } from "@oepnvnet/style";
import type { Fahrzeugkachel, Kartenfahrzeug, Kartenhalt, Kartenzelle } from "../../lib/antworten.ts";

/** Klassen des Servers in fester Reihenfolge; ihr Index steht im Zahlenfeld. */
export const KLASSEN: Fahrzeugklasse[] = ["zug", "sbahn", "stadtbahn", "bus", "faehre", "sonst"];
// Zeichenreihenfolge je Klasse: Busse unten, Züge oben
const RANG = [3, 2, 1, 0, 2, 0];
const STUFEN: Fahrtstufe[] = ["gut", "zaeh", "schlecht", "ohne"];

/** Die Stufe als Zahl für die Grafikkarte: 0 gut, 1 zäh, 2 schlecht, 3 ohne gemeldete Zeiten (wie stufeVerspaetung). */
export function stufeNummer(verspaetungSekunden: number | null | undefined, echtzeit = true) {
  const minuten = !echtzeit || verspaetungSekunden == null ? null : Math.round(verspaetungSekunden / 60);
  return STUFEN.indexOf(stufeVerspaetung(minuten));
}

/** Erscheinen und Verschwinden dauern so lange, in Millisekunden */
export const BLENDE_MS = 600;

const s = (sekunden: number) => sekunden * 1000;

/** Ein Abschnitt der Fahrt eines Fahrzeugs, Zeiten in Millisekunden. */
interface Bein extends Abschnitt { von: string; nach: string; ab_soll: number; an_soll: number; schluessel: string }
/** Ein Fahrzeug auf der Karte. x, y: Mercator; geht: seit wann es ausblendet, null solange es fährt; index: Platz in liste. */
export interface Fahrzeug {
  id: string; bewegung: Bewegung; beine: Bein[]; seit: number; geht: number | null; hinweis: number; kachel: string; index: number; x: number; y: number; richtung?: number;
  gerechnet?: boolean; daten: Kartenfahrzeug; klasse: number; halbmesser: number; stufe: number; text: string; lon: number; lat: number;
}
/** Eine Antwort je Kachel „z/x/y“; daten fehlen, wenn sie nicht kam. */
export interface Kachelantwort { kachel: string; daten: Partial<Fahrzeugkachel> | null | undefined }

export class Flotte {
  #ort: Lage = [0, 0, 0, 0];

  /** id → Fahrzeug */
  fahrzeuge = new Map<string, Fahrzeug>();
  /** Fahrzeuge in Zeichenreihenfolge (Busse unten, Fernzüge oben) */
  liste: Fahrzeug[] = [];
  /** Wege je Schlüssel; profilFuer (bewegung.ts) merkt sich dort die Tabelle je Klasse */
  wege = new Map<string, Weg>();
  stand = 0;
  naechster = 0;
  zellen: Kartenzelle[] = [];
  halte = new Map<string, Kartenhalt>();
  // Zahlenfelder für den Zeichner: je Fahrzeug x, y (relativ zu mitte), Halbmesser, Art, Deckkraft
  kapazitaet = 0;
  lage = new Float32Array(0);
  aussehen = new Float32Array(0);
  anzahl = 0;
  version = 0; // steigt, wenn sich aussehen ändert
  runde = 0;
  zeiger = 0; // hier geht das Rechnen im nächsten Bild weiter
  mx = NaN;
  my = NaN;
  blendend = new Set<Fahrzeug>(); // Fahrzeuge, die gerade erscheinen oder verschwinden
  aufgeraeumt = 0;
  gewaehlt: string | null = null;
  /** Eine Linie ist gewählt: Nur ihre Fahrzeuge zählen, die übrigen stehen blass dahinter und lassen sich nicht wählen. */
  nur: Set<string> | null = null;
  /** Die Schrift auf den Fahrzeugen, oder null: nur Punkte */
  schilder: Schilder | null = null;

  /**
   * Übernimmt die Antworten aller Kacheln eines Standes. antworten: [{ kachel: "z/x/y", daten }].
   * geladen: alle Kacheln, die zu diesem Stand gehören (auch solche ohne Antwort, die noch laden: deren Fahrzeuge
   * bleiben). Fahrzeuge aus einer geladenen Kachel, die nicht mehr kommen, blenden aus; Fahrzeuge aus Kacheln außerhalb
   * der geladenen fallen weg (sie liegen außerhalb des Bilds). jetzt: Millisekunden.
   */
  uebernehme(antworten: Kachelantwort[], jetzt: number, geladen = antworten.map((a) => a.kachel)) {
    const gesehen = new Set<string>();
    const imBild = new Set(geladen);
    const neueWege = new Map<string, Weg>();
    for (const { kachel, daten } of antworten) {
      if (!daten) continue;
      this.stand = Math.max(this.stand, s(daten.stand ?? 0));
      this.naechster = Math.max(this.naechster, s(daten.naechster ?? 0));
      for (const [k, w] of Object.entries(daten.wege ?? {})) {
        if (neueWege.has(k)) continue;
        const alt = this.wege.get(k);
        if (alt && alt.text === w.punkte && gleichesTempo(alt.tempo, w.tempo)) { neueWege.set(k, alt); continue; }
        const punkte = dekodiere(w.punkte);
        if (punkte) neueWege.set(k, { text: w.punkte, punkte, laengen: vermesse(punkte), art: w.art, tempo: Array.isArray(w.tempo) ? w.tempo : null });
      }
      for (const [id, h] of Object.entries(daten.halte ?? {})) this.halte.set(id, h);
      for (const f of daten.fahrzeuge ?? []) {
        if (gesehen.has(f.id)) continue;
        gesehen.add(f.id);
        this.#nimm(f, kachel, neueWege, jetzt);
      }
    }
    // Wege, die eine Kachel außerhalb dieses Stands noch braucht, bleiben, bis das Fahrzeug weg ist
    for (const f of this.fahrzeuge.values()) {
      if (gesehen.has(f.id)) continue;
      if (!imBild.has(f.kachel)) { this.fahrzeuge.delete(f.id); this.blendend.delete(f); continue; }
      if (f.geht == null) { f.geht = jetzt; this.blendend.add(f); }
      for (const b of f.beine) if (!neueWege.has(b.schluessel) && this.wege.has(b.schluessel)) neueWege.set(b.schluessel, this.wege.get(b.schluessel)!);
    }
    this.wege = neueWege;
    this.zellen = antworten.flatMap((a) => a.daten?.zellen ?? []);
    this.#ordne();
  }

  #nimm(roh: Kartenfahrzeug, kachel: string, wege: Map<string, Weg>, jetzt: number) {
    const beine: Bein[] = [];
    for (const b of roh.beine ?? []) {
      const w = wege.get(b.weg);
      if (!w || !(b.an >= b.ab)) continue;
      beine.push({ von: b.von, nach: b.nach, ab: s(b.ab), an: s(b.an), ab_soll: s(b.ab_soll), an_soll: s(b.an_soll), schluessel: b.weg, weg: w.punkte, laengen: w.laengen, wegDaten: w, klasse: roh.klasse, nr: 0 });
    }
    const bisher = this.fahrzeuge.get(roh.id);
    const neu = !bisher;
    // Was hier fehlt (daten, klasse, stufe …), setzen die Zeilen darunter
    const f = bisher ?? { id: roh.id, bewegung: new Bewegung(), beine: [], seit: jetzt, geht: null, hinweis: 0, kachel, index: -1 } as unknown as Fahrzeug;
    if (neu) {
      this.fahrzeuge.set(roh.id, f);
      this.blendend.add(f);
      // Bis zum ersten Rechnen steht es da, wo der Server es zum Stand sah
      f.x = merc(roh.lon, 0); f.y = merc(roh.lat, 1);
    }
    f.kachel = kachel;
    if (f.geht != null) { f.geht = null; f.seit = Math.min(f.seit, jetzt - BLENDE_MS); }
    f.daten = roh;
    f.klasse = Math.max(0, KLASSEN.indexOf(roh.klasse));
    f.halbmesser = halbmesser(roh.klasse, roh.art);
    f.stufe = stufeNummer(roh.verspaetung, roh.echtzeit !== false);
    f.text = schildText(roh);
    f.lon = roh.lon; f.lat = roh.lat;
    if (!beine.length) { f.beine = []; return; }
    // Abschnitte zählen fortlaufend: ein bekannter behält seine Nummer, ein neuer schließt an den an, dessen Ziel
    // sein Anfang ist. Passt nichts (andere Fahrt, große Lücke), beginnt die Bewegung neu.
    const alt = f.beine;
    const schluessel = (b: Bein) => b.von + "|" + b.ab_soll;
    const bekannt = alt.find((a) => schluessel(a) === schluessel(beine[0]));
    const vorgaenger = alt.findLast((a) => a.nach === beine[0].von && a.an_soll <= beine[0].ab_soll);
    let start: number;
    if (bekannt) start = bekannt.nr;
    else if (vorgaenger) start = vorgaenger.nr + 1;
    else { start = alt.length ? alt.at(-1)!.nr + 2 : 0; if (alt.length) f.bewegung = new Bewegung(); }
    beine.forEach((b, i) => (b.nr = start + i));
    // Den Abschnitt davor behalten: Dort steht das Fahrzeug vielleicht noch, während es aufholt
    const davor = alt.filter((a) => a.nr === start - 1);
    f.beine = [...davor, ...beine];
    if (!neu) f.bewegung.neueAntwort(f.beine, jetzt);
  }

  #ordne() {
    this.liste = [...this.fahrzeuge.values()].sort((a, b) => Number(a.id === this.gewaehlt) - Number(b.id === this.gewaehlt) || (this.nur ? Number(this.nur.has(a.id)) - Number(this.nur.has(b.id)) : 0) || RANG[a.klasse] - RANG[b.klasse] || a.halbmesser - b.halbmesser);
    this.anzahl = this.liste.length;
    if (this.anzahl > this.kapazitaet) {
      this.kapazitaet = Math.ceil(this.anzahl * 1.25);
      this.lage = new Float32Array(this.kapazitaet * 3);
      this.aussehen = new Float32Array(this.kapazitaet * 4);
    }
    // Neue Plätze: Lage und Deckkraft dorthin mitnehmen (gerechnet wird nicht jedes Fahrzeug in jedem Bild)
    this.liste.forEach((f, i) => {
      f.index = i;
      this.#aussehen(f);
      if (f.x != null && Number.isFinite(this.mx)) { this.lage[i * 3] = f.x - this.mx; this.lage[i * 3 + 1] = f.y - this.my; }
      this.lage[i * 3 + 2] = this.blendend.has(f) ? 0 : 1;
    });
    this.version++;
  }

  #aussehen(f: Fahrzeug) {
    const ohne = f.stufe === 3 ? 1 : 0;
    const gewaehlt = f.id === this.gewaehlt ? 1 : 0;
    const schild = this.schilder?.zu(f.text), i = f.index * 4;
    this.aussehen[i] = f.halbmesser;
    this.aussehen[i + 1] = f.stufe + 4 * ohne + 8 * gewaehlt + (this.nur && !this.nur.has(f.id) ? 16 : 0);
    this.aussehen[i + 2] = schild?.nr ?? -1;
    this.aussehen[i + 3] = schild?.halb ?? 0;
  }

  /** Wählt ein Fahrzeug (id oder null); es liegt oben und wird größer und mit Rand gezeichnet. */
  waehle(id: string | null) {
    if (id === this.gewaehlt) return;
    this.gewaehlt = id;
    this.#ordne();
  }

  /** Zeigt nur diese Fahrzeuge kräftig (die einer Linie), null: alle. */
  zeigeNur(ids: Set<string> | null) {
    this.nur = ids;
    this.#ordne();
  }

  /** Schreibt das Aussehen aller neu, etwa wenn die Schrift der Schilder fertig geladen ist. */
  frischeAuf() {
    this.liste.forEach((f) => this.#aussehen(f));
    this.version++;
  }

  /**
   * Rechnet die Lage zur Zeit t (Millisekunden) in this.lage, relativ zum Bezugspunkt [mx, my] (Mercator).
   * sanft = false: ohne Gleiten und Blenden (weniger Bewegung). bereich: [x0, y0, x1, y1] in Mercator; Fahrzeuge
   * außerhalb werden nur in jeder vierten Runde gerechnet. budgetMs: so lange darf ein Bild rechnen; reicht es nicht
   * für alle, geht es im nächsten Bild beim nächsten Fahrzeug weiter (bei Zehntausenden weit draußen bewegt sich
   * ohnehin keins um mehr als einen Bildpunkt je Bild). Gibt die Zahl gerechneter Fahrzeuge zurück.
   */
  rechne(t: number, { mx = 0, my = 0, sanft = true, bereich = null, budgetMs = 4 }: { mx?: number; my?: number; sanft?: boolean; bereich?: [number, number, number, number] | null; budgetMs?: number } = {}) {
    const ort = this.#ort;
    const lage = this.lage, liste = this.liste, n = liste.length;
    // Verschoben: alle Lagen neu auf den Bezugspunkt schreiben (billig), sonst nur die gerechneten
    if (mx !== this.mx || my !== this.my) { this.mx = mx; this.my = my; this.verschiebe(mx, my); }
    // Erscheinen, Ausblenden, Ankunft am Ziel: nur für die, die gerade blenden oder am Ende ihrer Fahrt sind
    let weg = false;
    for (const f of this.blendend) {
      let alpha = 1;
      if (sanft) {
        alpha = Math.min(1, (t - f.seit) / BLENDE_MS);
        if (f.geht != null) alpha = Math.min(alpha, 1 - (t - f.geht) / BLENDE_MS);
      } else if (f.geht != null) alpha = 0;
      lage[f.index * 3 + 2] = Math.max(0, alpha);
      if (f.geht != null && alpha <= 0) weg = true;
      else if (f.geht == null && alpha >= 1) this.blendend.delete(f);
    }
    const aussen = this.runde++ % 4 === 0;
    const start = performance.now();
    let i = 0, gerechnet = 0;
    for (; i < n; i++) {
      if ((i & 255) === 255 && performance.now() - start > budgetMs) break;
      const k = (this.zeiger + i) % n;
      const f = liste[k];
      if (f.geht != null) continue;
      if (!f.gerechnet) {
        f.x = merc(f.lon, 0); f.y = merc(f.lat, 1); f.gerechnet = true;
        lage[k * 3] = f.x - mx; lage[k * 3 + 1] = f.y - my;
        if (!this.blendend.has(f)) lage[k * 3 + 2] = 1;
      }
      const beine = f.beine;
      if (!beine.length) continue;
      const letztes = beine[beine.length - 1];
      // Am Ziel der Fahrt angekommen: ausblenden
      if (f.daten.ende && t > letztes.an) { f.geht = t; this.blendend.add(f); continue; }
      if (bereich && !aussen && (f.x < bereich[0] || f.x > bereich[2] || f.y < bereich[1] || f.y > bereich[3])) continue;
      const fs = f.bewegung.zeige(beine, t, sanft)!;
      ortBei(beine, fs, f.hinweis, ort);
      f.hinweis = ort[3];
      f.x = ort[0]; f.y = ort[1]; f.richtung = ort[2];
      lage[k * 3] = ort[0] - mx;
      lage[k * 3 + 1] = ort[1] - my;
      gerechnet++;
    }
    this.zeiger = n ? (this.zeiger + i) % n : 0;
    // Ausgeblendete Fahrzeuge höchstens einmal je Sekunde entfernen: bei Zehntausenden endet fast jedes Bild eine Fahrt
    if (weg && t - this.aufgeraeumt >= 1000) this.#aufraeumen(t);
    return gerechnet;
  }

  /** Schreibt die zuletzt gerechnete Lage neu, bezogen auf einen anderen Punkt (die Karte wurde verschoben). */
  verschiebe(mx: number, my: number) {
    for (let i = 0; i < this.liste.length; i++) {
      const f = this.liste[i];
      if (f.x == null) continue;
      this.lage[i * 3] = f.x - mx;
      this.lage[i * 3 + 1] = f.y - my;
    }
  }

  #aufraeumen(t: number) {
    this.aufgeraeumt = t;
    const bleibt = this.liste.filter((f) => f.geht == null || t - f.geht < BLENDE_MS);
    if (bleibt.length === this.liste.length) return;
    for (const f of this.liste) if (f.geht != null && t - f.geht >= BLENDE_MS) { this.fahrzeuge.delete(f.id); this.blendend.delete(f); }
    // Die Reihenfolge bleibt, nur die Lücken schließen sich: kein neues Sortieren
    const lage = this.lage;
    bleibt.forEach((f, i) => {
      if (f.index !== i) { lage[i * 3] = lage[f.index * 3]; lage[i * 3 + 1] = lage[f.index * 3 + 1]; lage[i * 3 + 2] = lage[f.index * 3 + 2]; }
      f.index = i;
      this.#aussehen(f);
    });
    this.liste = bleibt;
    this.anzahl = bleibt.length;
    this.version++;
  }

  /** Alle Fahrzeuge höchstens `grenze` von einem Punkt entfernt, das nächste zuerst: an einem Bahnhof liegen mehrere übereinander. */
  nahe(x: number, y: number, grenze: number): Fahrzeug[] {
    const treffer: [d2: number, f: Fahrzeug][] = [];
    for (const f of this.liste) {
      if (f.geht != null || f.x == null || (this.nur && !this.nur.has(f.id))) continue;
      const d2 = (f.x - x) ** 2 + (f.y - y) ** 2;
      if (d2 <= grenze * grenze) treffer.push([d2, f]);
    }
    return treffer.sort((a, b) => a[0] - b[0]).map(([, f]) => f);
  }

  /** Das Fahrzeug, dessen Mittelpunkt dem Punkt (Mercator) am nächsten liegt, höchstens grenze entfernt. */
  naechstes(x: number, y: number, grenze: number) {
    let best: Fahrzeug | null = null, d2 = grenze * grenze;
    for (const f of this.liste) {
      if (f.geht != null || f.x == null || (this.nur && !this.nur.has(f.id))) continue;
      const d = (f.x - x) ** 2 + (f.y - y) ** 2;
      if (d < d2) { d2 = d; best = f; }
    }
    return best;
  }
}

function gleichesTempo(a: number[] | null | undefined, b: number[] | null | undefined) {
  if (!Array.isArray(a) || !Array.isArray(b)) return !Array.isArray(a) && !Array.isArray(b);
  return a.length === b.length && a.every((x, i) => x === b[i]);
}

function merc(grad: number, achse: 0 | 1) {
  if (achse === 0) return (grad + 180) / 360;
  const sin = Math.sin((grad * Math.PI) / 180);
  return 0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI);
}
