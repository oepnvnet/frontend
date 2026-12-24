// Die Farben des Kartengrunds im dunklen Modus, aus den Farben der Seite gemischt: Land knapp heller als der Grund der
// Seite, Wasser und Wald nur ein Hauch Blau und Grün, Straßen und Gleise als hellere Linien.

import { BLAU, GRUEN } from "./hell.ts";
import { mische } from "./mischen.ts";
import type { Seitenfarben } from "../grundkarte.ts";
import type { Kartenfarben } from "./ebenen.ts";

/** f: Farben der Seite (farbenDerSeite). */
export default function dunkel(f: Seitenfarben): Kartenfarben {
  const land = mische(f.grund, f.flaeche, 0.35);
  const wasser = mische(land, BLAU, 0.2);
  return {
    land,
    wasser,
    wald: mische(land, GRUEN, 0.13),
    gruen: mische(land, GRUEN, 0.08),
    bebaut: mische(land, f.tinte, 0.035),
    gewerbe: mische(land, f.tinte, 0.055),
    gebaeude: mische(land, f.tinte, 0.08),
    strasse: mische(land, f.tinte, 0.1),
    strasseRand: land,
    hauptstrasse: mische(land, f.tinte, 0.16),
    hauptstrasseRand: land,
    hauptstrasseFern: mische(land, f.tinte, 0.13),
    autobahn: mische(land, f.tinte, 0.24),
    autobahnRand: land,
    autobahnFern: mische(land, f.tinte, 0.2),
    gleis: mische(land, f.tinte, 0.34),
    grenze: mische(land, f.tinte, 0.36),
    grenzeLand: mische(land, f.tinte, 0.2),
    schrift: f.tinte2,
    schriftStark: mische(f.tinte, f.tinte2, 0.3),
    schriftWasser: mische(wasser, f.tinte2, 0.6),
    hof: land,
    hofWasser: wasser,
  };
}
