// Die Zeichen auf der Karte: ein Symbol aus @oepnvnet/style in einem Kreis auf dem Grund der Seite. MapLibre braucht sie als
// Bild; gezeichnet werden sie aus denselben Daten wie das Symbol in der Oberfläche.

import { SYMBOLE, type SymbolName } from "@oepnvnet/style";
import type { Map as Karte } from "maplibre-gl";
import type { Seitenfarben } from "./grundkarte.ts";

/** Durchmesser in CSS-Pixeln, und wie viele Bildpunkte je CSS-Pixel */
const GROESSE = 26, SCHARF = 2;

/** Name des Bilds → Symbol und Farbe */
const ZEICHEN: Record<string, { symbol: SymbolName; farbe: (f: Seitenfarben) => string; /** Kreis gefüllt, Symbol in der Farbe des Grunds */ voll?: boolean }> = {
  ausfall: { symbol: "zu", farbe: (f) => f.schlecht },
  "ausfall-ganz": { symbol: "zu", farbe: (f) => f.schlecht, voll: true },
  sperrung: { symbol: "sperrung", farbe: (f) => f.schlecht },
  baustelle: { symbol: "baustelle", farbe: (f) => f.tinte },
  warnung: { symbol: "warnung", farbe: (f) => f.tinte },
  aufzug: { symbol: "aufzug", farbe: (f) => f.schlecht },
  rad: { symbol: "rad", farbe: (f) => f.tinte },
  roller: { symbol: "roller", farbe: (f) => f.tinte },
  auto: { symbol: "auto", farbe: (f) => f.tinte },
};

/** Ein Zeichen als SVG-Text. */
export function zeichenSvg(symbol: SymbolName, farbe: string, grund: string, voll = false) {
  const inhalt = SYMBOLE[symbol].map(([element, angaben]) => `<${element} ${Object.entries(angaben).map(([k, v]) => `${k}="${v}"`).join(" ")}/>`).join("");
  const r = GROESSE / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${GROESSE * SCHARF}" height="${GROESSE * SCHARF}" viewBox="0 0 ${GROESSE} ${GROESSE}">`
    + `<circle cx="${r}" cy="${r}" r="${r - 1}" fill="${voll ? farbe : grund}" stroke="${voll ? grund : farbe}" stroke-width="1.5"/>`
    + `<g transform="translate(5.5 5.5) scale(.625)" fill="none" stroke="${voll ? grund : farbe}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">${inhalt}</g></svg>`;
}

/** Legt alle Zeichen in den Farben der Seite in die Karte oder tauscht sie aus (hell und dunkel). */
export async function ladeZeichen(karte: Pick<Karte, "hasImage" | "addImage" | "updateImage">, f: Seitenfarben) {
  await Promise.all(Object.entries(ZEICHEN).map(async ([name, z]) => {
    const bild = new Image(GROESSE * SCHARF, GROESSE * SCHARF);
    bild.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(zeichenSvg(z.symbol, z.farbe(f), f.grund, z.voll));
    await bild.decode();
    if (karte.hasImage(name)) karte.updateImage(name, bild);
    else karte.addImage(name, bild, { pixelRatio: SCHARF });
  }));
}
