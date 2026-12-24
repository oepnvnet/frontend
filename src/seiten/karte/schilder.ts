// Die Schrift auf den Fahrzeugen: Nah dran steht auf jedem seine Linie („132“, „RE5“). Jeder Text steht einmal in einem Bild
// aus gleich großen Feldern, der Zeichner schneidet sich sein Feld heraus. So bleibt es ein Aufruf an die Grafikkarte für alle.

import { name } from "./worte.ts";
import type { Fahrzeugkopf } from "../../lib/antworten.ts";

/** Ein Feld in CSS-Pixeln und die Schärfe des Bilds */
export const FELD = { breite: 76, hoehe: 20, scharf: 2 };
const SEITE = 2048;
export const SPALTEN = Math.floor(SEITE / (FELD.breite * FELD.scharf));
const ZEILEN = Math.floor(SEITE / (FELD.hoehe * FELD.scharf));
/** Platz links und rechts vom Text */
const RAND = 6;

export interface Schild { nr: number; halb: number }
const KEINS: Schild = { nr: -1, halb: 0 };

/** Der kurze Name für ein Schild: ohne „Bus“ und „Tram“ davor, bei Zügen wie an der Anzeige („ICE 578“). */
export const schildText = (f: Fahrzeugkopf) => (f.klasse === "zug" ? name(f) : f.linie).trim();

export class Schilder {
  bild: HTMLCanvasElement;
  version = 0; // steigt, wenn ein Text dazukommt
  #stift: CanvasRenderingContext2D | null;
  #nach = new Map<string, Schild>();

  constructor(bild = document.createElement("canvas")) {
    this.bild = bild;
    bild.width = bild.height = SEITE;
    this.#stift = bild.getContext("2d");
    this.#richte();
  }

  #richte() {
    const s = this.#stift;
    if (!s) return;
    s.font = `600 ${11.5 * FELD.scharf}px Poppins, system-ui, sans-serif`;
    s.textAlign = "center"; s.textBaseline = "middle"; s.fillStyle = "#fff";
  }

  /** Die Schrift der Seite ist da: alle Texte neu zeichnen, denn vorher standen sie in einer anderen. */
  neu() {
    this.#stift?.clearRect(0, 0, SEITE, SEITE);
    this.#nach.clear();
    this.#richte();
    this.version++;
  }

  /** Das Schild zu einem Text; nr -1, wenn er zu lang ist oder das Bild voll: Dann bleibt das Fahrzeug ein Punkt. */
  zu(text: string): Schild {
    if (!text) return KEINS;
    const da = this.#nach.get(text);
    if (da) return da;
    const nr = this.#nach.size, s = this.#stift;
    if (!s || nr >= SPALTEN * ZEILEN) return KEINS;
    const breite = s.measureText(text).width / FELD.scharf;
    if (breite + 2 * RAND > FELD.breite) { this.#nach.set(text, KEINS); return KEINS; }
    const x = (nr % SPALTEN + 0.5) * FELD.breite * FELD.scharf, y = (Math.floor(nr / SPALTEN) + 0.5) * FELD.hoehe * FELD.scharf;
    s.fillText(text, x, y + 1.5);
    const schild = { nr, halb: breite / 2 + RAND };
    this.#nach.set(text, schild);
    this.version++;
    return schild;
  }
}
