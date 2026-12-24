// Der Stil der Karte: der Kartengrund (Land, Wasser, Wald, Straßen, Gleise, Grenzen, Namen) aus den eigenen
// Vektorkacheln unter /kartengrund/, darüber die Wege, auf denen gerade gefahren wird, Zahlen je Zelle, wo Fahrzeuge
// nur gezählt werden, und die Fahrt des gewählten Fahrzeugs. Die Fahrzeuge selbst zeichnet zeichner.ts über alles.
// Farben aus den Farben der Seite (hell und dunkel).

import { breiteAus, laengeAus } from "./kacheln.ts";
import dunkel from "./grund/dunkel.ts";
import hell from "./grund/hell.ts";
import { GLYPHEN, QUELLE, flaechen, linien, namen, type Kartenfarben } from "./grund/ebenen.ts";
import { helligkeit } from "./grund/mischen.ts";
import type { ExpressionSpecification, LayerSpecification, StyleSpecification } from "@maplibre/maplibre-gl-style-spec";
import type { Map as Karte } from "maplibre-gl";
import type { Fahrzeugklasse } from "@oepnvnet/style";
import type { Kartenzelle } from "../../lib/antworten.ts";
import type { Weg } from "./bewegung.ts";

/** Farben der Seite, aus den CSS-Variablen von @oepnvnet/style gelesen. */
export function farbenDerSeite(element = document.documentElement) {
  const s = getComputedStyle(element);
  const v = (n: string) => s.getPropertyValue(n).trim();
  return {
    grund: v("--grund") || "#ffffff", flaeche: v("--flaeche") || "#efefec", tinte: v("--tinte") || "#161616",
    tinte2: v("--tinte-2") || "#5e5e5e", tinte3: v("--tinte-3") || "#8f8f8f", linie: v("--linie") || "#dedede", linie2: v("--linie-2") || "#bdbdbd",
    gut: v("--f-gut") || "#2f9a66", zaeh: v("--f-zaeh") || "#e0a81a", schlecht: v("--f-schlecht") || "#d8352c", gelb: v("--gelb") || "#fbd41d",
  };
}

export type Seitenfarben = ReturnType<typeof farbenDerSeite>;

/** Die Farben des Kartengrunds zum Modus der Seite: dunkel, wenn der Grund der Seite dunkel ist. */
export const kartenfarben = (f: Seitenfarben): Kartenfarben => (helligkeit(f.grund) < 0.3 ? dunkel(f) : hell(f));

const leer = (): GeoJSON.FeatureCollection => ({ type: "FeatureCollection", features: [] });

/** Ein Weg (Mercator-Punkte) als Linie in Länge und Breite. */
export const linieAus = (punkte: ArrayLike<number>) => {
  const koordinaten: [number, number][] = [];
  for (let i = 0; i < punkte.length; i += 2) koordinaten.push([laengeAus(punkte[i]), breiteAus(punkte[i + 1])]);
  return koordinaten;
};

const luftlinie: ExpressionSpecification = ["==", ["get", "art"], "luftlinie"];

/** Die Ebenen über dem Grund: Wege, Zellen, die Fahrt des gewählten Fahrzeugs. */
function eigeneEbenen(f: Seitenfarben, p: Kartenfarben): LayerSpecification[] {
  // Nah dran schmaler als die Straße, auf der die Fahrt liegt: deren Ränder bleiben links und rechts sichtbar
  const fahrtBreite: ExpressionSpecification = ["interpolate", ["linear"], ["zoom"], 5, 2.5, 12, 3, 17, 3.5];
  return [
    // Wege, auf denen gerade jemand fährt: Gleise wie die Gleise des Grunds (weit draußen sind sie die einzigen),
    // Straßen zart. Luftlinien gestrichelt: Dort ist der Weg nicht bekannt.
    {
      id: "wege", type: "line", source: "wege", filter: ["!", luftlinie],
      layout: { "line-cap": "round", "line-join": "round" },
      paint: {
        "line-color": ["match", ["get", "art"], "strasse", p.hauptstrasseRand, p.gleis],
        "line-opacity": ["match", ["get", "art"], "strasse", 0.6, 0.85],
        "line-width": ["interpolate", ["linear"], ["zoom"], 5, 0.6, 9, 1, 14, 2],
      },
    },
    {
      id: "luftlinien", type: "line", source: "wege", filter: luftlinie,
      paint: { "line-color": p.gleis, "line-opacity": 0.55, "line-width": 1, "line-dasharray": [2, 3] },
    },
    // Wo Fahrzeuge bei diesem Zoom nur gezählt werden: ein Fleck je Zelle, größer mit mehr Fahrzeugen
    {
      id: "zellen", type: "circle", source: "zellen",
      paint: {
        "circle-color": f.tinte3, "circle-opacity": 0.16, "circle-stroke-width": 0, "circle-blur": 0.15,
        "circle-radius": ["interpolate", ["linear"], ["zoom"], 5, ["*", 0.7, ["sqrt", ["get", "n"]]], 10, ["*", 1.8, ["sqrt", ["get", "n"]]]],
      },
    },
    // Die Fahrt des gewählten Fahrzeugs über den Straßen: vor ihm kräftig, hinter ihm leise, Luftlinien gestrichelt
    // Hinter dem Fahrzeug blass in der Farbe der Fahrt, damit es nicht wie ein Gleis aussieht
    { id: "fahrt-hinter", type: "line", source: "fahrt", filter: ["all", ["==", ["get", "teil"], "hinter"], ["!", luftlinie]], layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": f.tinte, "line-width": fahrtBreite, "line-opacity": 0.28 } },
    { id: "fahrt-vor", type: "line", source: "fahrt", filter: ["all", ["==", ["get", "teil"], "vor"], ["!", luftlinie]], layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": f.tinte, "line-width": fahrtBreite } },
    { id: "fahrt-luftlinie", type: "line", source: "fahrt", filter: luftlinie, paint: { "line-color": f.tinte, "line-opacity": ["match", ["get", "teil"], "vor", 1, 0.28], "line-width": 2, "line-dasharray": [1.5, 2] } },
    {
      id: "halte", type: "circle", source: "halte",
      paint: { "circle-color": f.grund, "circle-radius": 4, "circle-stroke-color": ["case", ["get", "vorbei"], f.tinte3, f.tinte], "circle-stroke-width": 2 },
    },
  ];
}

/** Alle Ebenen in ihrer Reihenfolge; ohne Kartengrund nur die eigenen auf ruhiger Fläche. */
function ebenen(f: Seitenfarben, mitGrund: boolean): LayerSpecification[] {
  const p = kartenfarben(f);
  if (!mitGrund) return [{ id: "grund", type: "background", paint: { "background-color": p.land } }, ...eigeneEbenen(f, p)];
  return [...flaechen(p), ...linien(p), ...eigeneEbenen(f, p), ...namen(p)];
}

/**
 * Der Stil für MapLibre. kacheln: Adresse der PMTiles-Datei des Kartengrunds (pmtiles://…) oder null, wenn sie
 * fehlt; dann bleibt die Fläche ruhig und die Fahrzeuge fahren trotzdem. Alles kommt von oepnv.net selbst.
 */
export function stil(kacheln: string | null, f: Seitenfarben): StyleSpecification {
  return {
    version: 8,
    // MapLibre braucht eine volle Adresse; {fontstack} und {range} setzt es selbst ein
    glyphs: location.origin + GLYPHEN,
    sources: {
      ...(kacheln ? { [QUELLE]: { type: "vector", url: kacheln } } : {}),
      wege: { type: "geojson", data: leer(), tolerance: 0.5 },
      zellen: { type: "geojson", data: leer() },
      fahrt: { type: "geojson", data: leer(), tolerance: 0.2 },
      halte: { type: "geojson", data: leer() },
    },
    layers: ebenen(f, Boolean(kacheln)),
  };
}

/** Setzt die Farben eines laufenden Stils neu, etwa nach dem Wechsel zwischen hell und dunkel. */
export function faerbe(karte: Pick<Karte, "getLayer" | "setPaintProperty">, f: Seitenfarben) {
  for (const ebene of ebenen(f, true)) {
    if (!ebene.paint || !karte.getLayer(ebene.id)) continue;
    for (const [eigenschaft, wert] of Object.entries(ebene.paint)) karte.setPaintProperty(ebene.id, eigenschaft as Parameters<Karte["setPaintProperty"]>[1], wert);
  }
}

/** Die Wege der Flotte als GeoJSON (ein Feature je Weg). */
export function wegeGeoJSON(wege: Map<string, Pick<Weg, "art" | "punkte">>): GeoJSON.FeatureCollection {
  const features: GeoJSON.Feature[] = [];
  for (const [k, w] of wege) features.push({ type: "Feature", id: features.length, properties: { k, art: w.art ?? "gleis" }, geometry: { type: "LineString", coordinates: linieAus(w.punkte) } });
  return { type: "FeatureCollection", features };
}

/** Zellen als Punkte, nur mit den gezeigten Klassen. */
export function zellenGeoJSON(zellen: Partial<Kartenzelle>[], klassen: Fahrzeugklasse[]): GeoJSON.FeatureCollection {
  const features: GeoJSON.Feature[] = [];
  for (const z of zellen) {
    const n = z.klassen ? klassen.reduce((s, k) => s + (z.klassen![k] ?? 0), 0) : z.n!;
    if (n > 0) features.push({ type: "Feature", properties: { n }, geometry: { type: "Point", coordinates: [z.lon!, z.lat!] } });
  }
  return { type: "FeatureCollection", features };
}
