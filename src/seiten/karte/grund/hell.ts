// Die Farben des Kartengrunds im hellen Modus, aus den Farben der Seite gemischt: ruhige Grautöne, ein wenig Grün für
// Wald und Parks, ein wenig Blau für Wasser. Nichts davon so kräftig wie die Punkte der Fahrzeuge.

import { mische } from "./mischen.ts";
import type { Seitenfarben } from "../grundkarte.ts";

/** Gedämpftes Blau und Grün, nur zum Mischen; nie unvermischt auf der Karte. */
export const BLAU = "#5f8fae", GRUEN = "#6f9a63";

/** f: Farben der Seite (farbenDerSeite). */
export default function hell(f: Seitenfarben) {
  const land = mische(f.grund, f.flaeche, 0.55);
  const wasser = mische(land, BLAU, 0.3);
  return {
    land,
    wasser,
    wald: mische(land, GRUEN, 0.2),
    gruen: mische(land, GRUEN, 0.12),
    bebaut: mische(land, f.tinte, 0.045),
    gewerbe: mische(land, f.tinte, 0.07),
    gebaeude: mische(land, f.tinte, 0.09),
    strasse: f.grund,
    strasseRand: mische(land, f.tinte, 0.16),
    hauptstrasse: f.grund,
    hauptstrasseRand: mische(land, f.tinte, 0.24),
    hauptstrasseFern: mische(land, f.tinte, 0.15),
    autobahn: f.grund,
    autobahnRand: mische(land, f.tinte, 0.32),
    autobahnFern: mische(land, f.tinte, 0.26),
    gleis: mische(land, f.tinte, 0.42),
    grenze: mische(land, f.tinte, 0.4),
    grenzeLand: mische(land, f.tinte, 0.25),
    schrift: f.tinte2,
    schriftStark: mische(f.tinte, f.tinte2, 0.3),
    schriftWasser: mische(wasser, f.tinte2, 0.6),
    hof: land,
    hofWasser: wasser,
  };
}
