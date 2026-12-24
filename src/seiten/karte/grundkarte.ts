// Der Stil der Karte: der Kartengrund (Land, Wasser, Wald, Straßen, Gleise, Grenzen, Namen) aus den eigenen
// Vektorkacheln unter /kartengrund/, darüber die Wege, auf denen gerade gefahren wird, Zahlen je Zelle, wo Fahrzeuge
// nur gezählt werden, und die Fahrt des gewählten Fahrzeugs. Die Fahrzeuge selbst zeichnet zeichner.ts über alles.
// Farben aus den Farben der Seite (hell und dunkel).

import { breiteAus, laengeAus } from "./kacheln.ts";
import dunkel from "./grund/dunkel.ts";
import hell from "./grund/hell.ts";
import { GLYPHEN, QUELLE, SCHRIFT, flaechen, linien, namen, type Kartenfarben } from "./grund/ebenen.ts";
import { helligkeit } from "./grund/mischen.ts";
import type { ExpressionSpecification, LayerSpecification, StyleSpecification } from "@maplibre/maplibre-gl-style-spec";
import type { Map as Karte } from "maplibre-gl";
import type { Fahrzeugklasse } from "@oepnvnet/style";
import type { Kachelausfall, Kachelhalt, Kartenzelle } from "../../lib/antworten.ts";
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

/** Ob eine Eigenschaft gesetzt ist; fehlt sie, gilt sie als falsch. */
const wahr = (name: string): ExpressionSpecification => ["==", ["get", name], true];
const luftlinie: ExpressionSpecification = ["==", ["get", "art"], "luftlinie"];

/** Ab diesem Zoom zeigt der Grund Straßen und Gleise genauer als die Wege der Fahrzeuge; die fallen dann weg. */
export const WEGE_BIS = 12;
/** Bis zu diesem Zoom sind Baustellen Punkte, darüber Zeichen */
const BAUSTELLE_ZEICHEN_AB = 9;
/** Weit draußen nur Zeichen, die sich nicht überdecken; nah dran alle */
const ohneGedraenge = (ab: number): ExpressionSpecification => ["step", ["zoom"], "never", ab, "always"];

/** Fällt weniger als dieser Anteil der Abfahrten aus, steht es nur in der Tafel des Halts. */
const AUSFALL_AB = 0.1;
/** Halte, an denen mindestens dieser Anteil und so viele Abfahrten ausfallen. */
const ausfallAb = (anteil: number, n: number): ExpressionSpecification => ["any", wahr("ganz"), ["all", [">=", ["get", "anteil"], anteil], [">=", ["get", "n"], n]]];

/** Die Ebenen, die ein Klick trifft, die wichtigste zuerst. */
export const TREFFBAR = ["ausfaelle", "aufzuege", "halt-gewaehlt", "halte-aus", "halte", "halte-netz", "leihen", "baustellen", "baustellen-weit"];

/** Die Ebenen über dem Grund: Wege, Zellen, Halte, Zeichen, die Fahrt des gewählten Fahrzeugs oder die gewählte Linie. */
function eigeneEbenen(f: Seitenfarben, p: Kartenfarben): LayerSpecification[] {
  // Nah dran schmaler als die Straße, auf der die Fahrt liegt: deren Ränder bleiben links und rechts sichtbar
  const fahrtBreite: ExpressionSpecification = ["interpolate", ["linear"], ["zoom"], 5, 2.5, 12, 3, 17, 3.5];
  const schwere: ExpressionSpecification = ["match", ["get", "schwere"], ["Severe", "Extreme"], f.schlecht, "Moderate", f.zaeh, f.tinte3];
  return [
    // Warnungen: die Fläche zart, der Rand kräftiger, damit Straßen und Fahrzeuge darauf lesbar bleiben
    { id: "warnungen", type: "fill", source: "warnungen", paint: { "fill-color": schwere, "fill-opacity": 0.13 } },
    { id: "warnungen-rand", type: "line", source: "warnungen", paint: { "line-color": schwere, "line-opacity": 0.7, "line-width": 1.2 } },
    // Wege, auf denen gerade jemand fährt: Gleise wie die Gleise des Grunds (weit draußen sind sie die einzigen),
    // Straßen zart. Luftlinien gestrichelt: Dort ist der Weg nicht bekannt.
    {
      id: "wege", type: "line", source: "wege", maxzoom: WEGE_BIS, filter: ["!", luftlinie],
      layout: { "line-cap": "round", "line-join": "round" },
      paint: {
        "line-color": ["match", ["get", "art"], "strasse", p.hauptstrasseRand, p.gleis],
        "line-opacity": ["match", ["get", "art"], "strasse", 0.6, 0.85],
        "line-width": ["interpolate", ["linear"], ["zoom"], 5, 0.6, 9, 1, 14, 2],
      },
    },
    {
      id: "luftlinien", type: "line", source: "wege", maxzoom: WEGE_BIS, filter: luftlinie,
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
    // Halte: ein kleiner leerer Ring, Bahnhöfe etwas größer; Fahrzeuge sind gefüllt und liegen darüber
    {
      id: "halte-netz", type: "circle", source: "halte-netz",
      paint: {
        "circle-color": f.grund, "circle-stroke-color": f.tinte2, "circle-stroke-width": ["interpolate", ["linear"], ["zoom"], 10, 1, 14, 1.5],
        "circle-radius": ["interpolate", ["linear"], ["zoom"], 10, ["case", wahr("bahn"), 2.2, 1.5], 14, ["case", wahr("bahn"), 5, 3], 17, ["case", wahr("bahn"), 7, 5]],
      },
    },
    {
      id: "halte", type: "circle", source: "halte",
      paint: { "circle-color": f.grund, "circle-radius": ["interpolate", ["linear"], ["zoom"], 8, ["case", wahr("klein"), 1.5, 4], 12, ["case", wahr("klein"), 3.5, 4]], "circle-stroke-color": ["case", ["get", "vorbei"], f.tinte3, f.tinte], "circle-stroke-width": ["case", wahr("klein"), 1.5, 2] },
    },
    {
      id: "baustellen-weit", type: "circle", source: "baustellen", maxzoom: BAUSTELLE_ZEICHEN_AB,
      paint: { "circle-color": ["case", wahr("gesperrt"), f.schlecht, f.tinte2], "circle-radius": 2.5, "circle-stroke-color": f.grund, "circle-stroke-width": 1 },
    },
    {
      id: "baustellen", type: "symbol", source: "baustellen", minzoom: BAUSTELLE_ZEICHEN_AB,
      layout: { "icon-image": ["case", wahr("gesperrt"), "sperrung", ["==", ["get", "art"], "warnung"], "warnung", "baustelle"], "icon-size": 0.9, "icon-overlap": ohneGedraenge(12), "symbol-sort-key": ["case", wahr("gesperrt"), 0, 1] },
    },
    {
      id: "leihen", type: "symbol", source: "leihen",
      layout: {
        "icon-image": ["match", ["get", "art"], "Rad", "rad", "Auto", "auto", "roller"], "icon-size": 0.85, "icon-overlap": ohneGedraenge(16), "symbol-sort-key": ["-", ["get", "n"]],
        "text-field": ["case", [">", ["get", "n"], 1], ["to-string", ["get", "n"]], ""], "text-font": SCHRIFT.mittel, "text-size": 11.5, "text-offset": [1.25, 0], "text-anchor": "left", "text-optional": true,
      },
      paint: { "text-color": f.tinte, "text-halo-color": f.grund, "text-halo-width": 1.5 },
    },
    { id: "aufzuege", type: "symbol", source: "aufzuege", layout: { "icon-image": "aufzug", "icon-size": 0.9, "icon-overlap": ohneGedraenge(12) } },
    // Hier fällt in der nächsten Stunde etwas aus. An einem Werktag trifft das 5.000 Halte, an den meisten 1 von 20 Abfahrten:
    // Ein Kreuz bekommt nur, wo es auffällt, weit draußen erst ab der Hälfte. Voll rot: Dort fährt gerade nichts ab
    {
      id: "ausfaelle", type: "symbol", source: "ausfaelle",
      filter: ["step", ["zoom"], ausfallAb(0.5, 2), 12, ausfallAb(0.25, 2), 14, ausfallAb(AUSFALL_AB, 1)],
      layout: {
        "icon-image": ["case", wahr("ganz"), "ausfall-ganz", "ausfall"], "icon-size": ["interpolate", ["linear"], ["zoom"], 10, 0.55, 14, 0.8], "icon-overlap": ohneGedraenge(14),
        "symbol-sort-key": ["-", ["*", ["get", "n"], ["get", "anteil"]]],
      },
    },
    { id: "halt-gewaehlt", type: "circle", source: "halt-gewaehlt", paint: { "circle-color": f.gelb, "circle-radius": 9, "circle-stroke-color": f.tinte, "circle-stroke-width": 2.5 } },
    { id: "ich", type: "circle", source: "ich", paint: { "circle-color": f.gelb, "circle-radius": 7, "circle-stroke-color": f.tinte, "circle-stroke-width": 2 } },
  ];
}

/** Die Namen der Halte, nah dran und nur wo Platz ist; Straßen und Stadtteile gehen vor. */
const haltnamen = (f: Seitenfarben): LayerSpecification[] => [{
  id: "halte-namen", type: "symbol", source: "halte-netz", minzoom: 14.5,
  layout: { "text-field": ["get", "kurz"], "text-font": SCHRIFT.mittel, "text-size": 11.5, "text-variable-anchor": ["left", "right", "top", "bottom"], "text-radial-offset": 0.9, "text-justify": "auto", "text-max-width": 9, "symbol-sort-key": ["case", wahr("bahn"), 0, 1] },
  paint: { "text-color": f.tinte, "text-halo-color": f.grund, "text-halo-width": 1.5 },
}];

/** Halte, die die gewählte Fahrt auslässt. Liegen über den Namen, sonst verdeckt ein Stadtteil das Kreuz. */
const AUSGELASSEN: LayerSpecification = { id: "halte-aus", type: "symbol", source: "halte", filter: wahr("aus"), layout: { "icon-image": "ausfall", "icon-size": 0.7, "icon-overlap": "always" } };

/** Alle Ebenen in ihrer Reihenfolge; ohne Kartengrund nur die eigenen auf ruhiger Fläche. */
function ebenen(f: Seitenfarben, mitGrund: boolean): LayerSpecification[] {
  const p = kartenfarben(f);
  if (!mitGrund) return [{ id: "grund", type: "background", paint: { "background-color": p.land } }, ...eigeneEbenen(f, p), AUSGELASSEN];
  // MapLibre setzt die Namen von oben nach unten: Was hier später steht, bekommt zuerst Platz
  return [...flaechen(p), ...linien(p), ...eigeneEbenen(f, p), ...haltnamen(f), ...namen(p), AUSGELASSEN];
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
      ...Object.fromEntries(["halte-netz", "halt-gewaehlt", "ausfaelle", "aufzuege", "warnungen", "baustellen", "leihen", "ich"].map((n) => [n, { type: "geojson" as const, data: leer() }])),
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

/** Ein Punkt für eine Quelle der Karte. */
const punkt = (o: { lon: number; lat: number }, eigenschaften: Record<string, unknown>): GeoJSON.Feature => ({ type: "Feature", properties: eigenschaften, geometry: { type: "Point", coordinates: [o.lon, o.lat] } });
export const sammlung = (features: GeoJSON.Feature[]): GeoJSON.FeatureCollection => ({ type: "FeatureCollection", features });

/** „Zwickau, Neumarkt“ heißt auf der Karte „Neumarkt“: Der Ort steht schon da. */
export const kurzerName = (name: string) => { const i = name.indexOf(", "); return i > 0 && !/^(hbf|bf|bahnhof|hauptbahnhof)\.?$/i.test(name.slice(i + 2)) ? name.slice(i + 2) : name; };

/** Klassen als Bits, wie der Server sie nennt: 1 Zug, 2 S-Bahn. */
const istBahnhof = (k: number) => (k & 3) > 0;
/**
 * Die Stadt, mit der hier fast jeder Halt anfängt („Köln Neumarkt“, „Köln Heumarkt“), oder leer. Manche Verbünde schreiben sie
 * ohne Komma vor jeden Namen; auf der Karte sagt sie nichts Neues.
 */
export function gemeinsamesWort(namen: string[]) {
  const je = new Map<string, number>();
  for (const n of namen) { const w = n.split(" ")[0]; if (/^[A-ZÄÖÜ][a-zäöüß]{2,}/.test(w)) je.set(w, (je.get(w) ?? 0) + 1); }
  const [wort, n] = [...je].sort((a, b) => b[1] - a[1])[0] ?? ["", 0];
  return n >= 10 && n > namen.length / 2 ? wort + " " : "";
}
export function haltePunkte(halte: Kachelhalt[]) {
  const stadt = gemeinsamesWort(halte.map((h) => h.name));
  const kurz = (name: string) => kurzerName(stadt && name.startsWith(stadt) && !/^(hbf|bf|süd|nord|ost|west|mitte)\b/i.test(name.slice(stadt.length)) ? name.slice(stadt.length) : name);
  return sammlung(halte.map((h) => punkt(h, { name: h.name, kurz: kurz(h.name), bahn: istBahnhof(h.k) })));
}
/** Ausfälle mit ihrem Gewicht, ohne die, die nie ein Kreuz bekommen. Fehlt die Zahl der geplanten (ältere Server), zählt, wie viele es sind. */
export const ausfallPunkte = (halte: Kachelausfall[]) => sammlung(halte.map((h) => ({ h, anteil: h.von ? h.n / h.von : Math.min(1, h.n / 4) })).filter((x) => x.anteil >= AUSFALL_AB)
  .map(({ h, anteil }) => punkt(h, { name: h.name, n: h.n, anteil, ganz: h.von === h.n, text: h.von ? `${h.n} von ${h.von} Abfahrten fallen aus` : "" })));
export const punkte = <T extends { lon: number; lat: number }>(liste: T[], eigenschaften: (x: T, i: number) => Record<string, unknown>) => sammlung(liste.map((x, i) => punkt(x, eigenschaften(x, i))));
