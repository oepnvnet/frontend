// Die Ebenen des Kartengrunds für MapLibre, für die Kacheln der Protomaps-Basemap (Version 4: earth, landcover,
// landuse, water, roads, boundaries, places, buildings). Die Farben kommen aus hell.ts oder dunkel.ts; die Namen stehen
// in Poppins, die Schrift liegt als Glyphen bei der Seite (public/assets/kartenschrift-1).

import type {
  ExpressionSpecification, FillLayerSpecification, LayerSpecification, LineLayerSpecification, SymbolLayerSpecification,
} from "@maplibre/maplibre-gl-style-spec";
import type hell from "./hell.ts";

/** Die Farben des Kartengrunds, wie hell.ts und dunkel.ts sie mischen. */
export type Kartenfarben = ReturnType<typeof hell>;
type Ausdruck = ExpressionSpecification;
/** Ebenen, die aus Kacheln zeichnen. */
type Quellebene = FillLayerSpecification | LineLayerSpecification | SymbolLayerSpecification;

/** Name der Quelle im Stil */
export const QUELLE = "grund";
/** Die Schriften, wie die Ordner unter public/assets/kartenschrift-1 heißen */
export const SCHRIFT = { normal: ["Poppins-Regular"], mittel: ["Poppins-Medium"] };
/** Wo die Glyphen liegen; der Stand im Namen, weil /assets/ für immer zwischengespeichert wird */
export const GLYPHEN = "/assets/kartenschrift-1/{fontstack}/{range}.pbf";

// Orte in anderer Schrift (script: „Cyrillic“, „Greek“) mit ihrem englischen Namen: für ihre Buchstaben liegen keine
// Glyphen bei der Seite, und lesen könnte sie hier kaum jemand. Ohne beides bleibt der Punkt ohne Namen
const NAME: Ausdruck = ["coalesce", ["get", "name:de"], ["case", ["has", "script"], ["get", "name:en"], ["get", "name"]]];
const zoom = (...stufen: number[]) => ["interpolate", ["exponential", 1.5], ["zoom"], ...stufen] as Ausdruck;
/**
 * Breite je Zoom, die sich nach einer Eigenschaft unterscheidet (MapLibre erlaubt den Zoom nur ganz außen): wahl ist
 * der Anfang eines match oder case, faelle [[Wert oder Bedingung, Breiten je Zoom]], sonst die Breiten aller übrigen.
 */
const breiteJe = (wahl: unknown[], zooms: number[], faelle: [fall: unknown, breiten: number[]][], sonst: number[]) =>
  ["interpolate", ["exponential", 1.5], ["zoom"], ...zooms.flatMap((z, i) => [z, [...wahl, ...faelle.flatMap(([w, b]) => [w, b[i]]), sonst[i]]])] as Ausdruck;
const art = (...arten: string[]): Ausdruck => ["in", ["get", "kind"], ["literal", arten]];
const genau = (...arten: string[]): Ausdruck => ["in", ["get", "kind_detail"], ["literal", arten]];

const ebene = <T extends Quellebene["type"]>(id: string, typ: T, quelleEbene: string, rest: Omit<Extract<Quellebene, { type: T }>, "id" | "type" | "source" | "source-layer">) =>
  ({ id, type: typ, source: QUELLE, "source-layer": quelleEbene, ...rest }) as LayerSpecification;

/** Flächen: Land, Bewuchs, Bebauung, Wasser, Gebäude. p: Farben aus hell.ts oder dunkel.ts. */
export function flaechen(p: Kartenfarben): LayerSpecification[] {
  return [
    // Grund ist Land: wo keine Kachel liegt (außerhalb des Rahmens, oder sie lädt nicht), bleibt eine ruhige Fläche
    { id: "grund", type: "background", paint: { "background-color": p.land } },
    // Weit draußen nur grob: Wald und Städte aus der Bodenbedeckung, bis die genaueren Flächen kommen
    ebene("bedeckung", "fill", "landcover", {
      filter: art("forest", "urban_area"),
      paint: {
        "fill-color": ["match", ["get", "kind"], "forest", p.wald, p.bebaut],
        "fill-opacity": ["interpolate", ["linear"], ["zoom"], 5, 1, 7, 0],
        "fill-antialias": false,
      },
    }),
    ebene("bebaut", "fill", "landuse", {
      filter: art("residential", "urban_area", "commercial", "retail", "industrial", "railway", "military", "aerodrome", "airfield"),
      paint: {
        "fill-color": ["match", ["get", "kind"], ["industrial", "railway", "commercial", "retail", "aerodrome", "airfield", "military"], p.gewerbe, p.bebaut],
        "fill-opacity": ["interpolate", ["linear"], ["zoom"], 6, 0, 8, 1],
        "fill-antialias": false,
      },
    }),
    ebene("wald", "fill", "landuse", {
      filter: art("forest", "wood", "nature_reserve", "national_park", "protected_area"),
      paint: {
        "fill-color": ["match", ["get", "kind"], ["forest", "wood"], p.wald, p.gruen],
        "fill-opacity": ["interpolate", ["linear"], ["zoom"], 5, 0, 7, 1],
        "fill-antialias": false,
      },
    }),
    ebene("gruen", "fill", "landuse", {
      filter: art("park", "garden", "grass", "grassland", "meadow", "cemetery", "allotments", "golf_course", "recreation_ground", "village_green", "playground", "pitch", "dog_park", "scrub", "heath", "wetland"),
      minzoom: 9,
      paint: { "fill-color": p.gruen, "fill-opacity": ["interpolate", ["linear"], ["zoom"], 9, 0, 11, 1] },
    }),
    ebene("wasser", "fill", "water", { filter: ["==", ["geometry-type"], "Polygon"], paint: { "fill-color": p.wasser } }),
    ebene("fluesse", "line", "water", {
      filter: ["all", ["==", ["geometry-type"], "LineString"], art("river", "canal", "stream")],
      minzoom: 9,
      layout: { "line-cap": "round", "line-join": "round" },
      paint: {
        "line-color": p.wasser,
        "line-width": breiteJe(["match", ["get", "kind"]], [9, 12, 13, 17], [["stream", [0, 0, 0.6, 2]]], [0.4, 1.2, 1.8, 8]),
      },
    }),
    ebene("gebaeude", "fill", "buildings", {
      minzoom: 13,
      paint: { "fill-color": p.gebaeude, "fill-opacity": ["interpolate", ["linear"], ["zoom"], 13, 0, 14, 1] },
    }),
  ];
}

/** Linien: Straßen, Gleise, Grenzen. Die Gleise über den Straßen: Auf ihnen fahren die Züge der Karte. */
export function linien(p: Kartenfarben): LayerSpecification[] {
  return [
    // Tunnel nur angedeutet
    ebene("strassen-tunnel", "line", "roads", {
      filter: ["all", ["has", "is_tunnel"], art("highway", "major_road")],
      minzoom: 11,
      paint: { "line-color": p.strasseRand, "line-width": zoom(11, 0.5, 17, 6), "line-opacity": 0.6 },
    }),
    // Ränder der Straßen ab Stadtzoom, darunter nur Linien
    ebene("nebenstrassen-rand", "line", "roads", {
      filter: ["all", ["!", ["has", "is_tunnel"]], art("minor_road", "other"), ["!=", ["get", "kind_detail"], "service"]],
      minzoom: 13,
      layout: { "line-cap": "round", "line-join": "round" },
      paint: { "line-color": p.strasseRand, "line-gap-width": zoom(13, 0.8, 17, 9), "line-width": zoom(13, 0.4, 17, 1) },
    }),
    ebene("hauptstrassen-rand", "line", "roads", {
      filter: ["all", ["!", ["has", "is_tunnel"]], ["==", ["get", "kind"], "major_road"]],
      minzoom: 11,
      layout: { "line-cap": "round", "line-join": "round" },
      paint: { "line-color": p.hauptstrasseRand, "line-gap-width": zoom(11, 1, 17, 12), "line-width": zoom(11, 0.4, 17, 1.2) },
    }),
    ebene("autobahnen-rand", "line", "roads", {
      filter: ["all", ["!", ["has", "is_tunnel"]], ["==", ["get", "kind"], "highway"]],
      minzoom: 9,
      layout: { "line-cap": "round", "line-join": "round" },
      paint: { "line-color": p.autobahnRand, "line-gap-width": zoom(9, 0.8, 17, 14), "line-width": zoom(9, 0.4, 17, 1.4) },
    }),
    ebene("wege-im-gruenen", "line", "roads", {
      filter: ["all", ["!", ["has", "is_tunnel"]], ["==", ["get", "kind"], "path"], ["!", genau("sidewalk", "crossing")]],
      minzoom: 15,
      paint: { "line-color": p.strasseRand, "line-width": zoom(15, 0.5, 17, 1.2), "line-dasharray": [2, 1.5] },
    }),
    ebene("nebenstrassen", "line", "roads", {
      filter: ["all", ["!", ["has", "is_tunnel"]], art("minor_road", "other")],
      minzoom: 11,
      layout: { "line-cap": "round", "line-join": "round" },
      paint: {
        "line-color": ["step", ["zoom"], p.strasseRand, 13, p.strasse],
        "line-width": breiteJe(["match", ["get", "kind_detail"]], [11, 13, 14, 17], [["service", [0, 0, 0.6, 4]]], [0.3, 0.8, 1.6, 9]),
      },
    }),
    ebene("hauptstrassen", "line", "roads", {
      filter: ["all", ["!", ["has", "is_tunnel"]], ["==", ["get", "kind"], "major_road"]],
      minzoom: 7,
      layout: { "line-cap": "round", "line-join": "round" },
      paint: {
        "line-color": ["step", ["zoom"], p.hauptstrasseFern, 11, p.hauptstrasse],
        "line-width": breiteJe(["match", ["get", "kind_detail"]], [7, 9, 11, 17], [[["primary", "trunk", "primary_link", "trunk_link"], [0.4, 0.6, 1, 12]]], [0, 0.2, 0.8, 10]),
      },
    }),
    ebene("autobahnen", "line", "roads", {
      filter: ["all", ["!", ["has", "is_tunnel"]], ["==", ["get", "kind"], "highway"]],
      layout: { "line-cap": "round", "line-join": "round" },
      paint: {
        "line-color": ["step", ["zoom"], p.autobahnFern, 9, p.autobahn],
        "line-width": breiteJe(["case"], [5, 9, 11, 17], [[["has", "is_link"], [0, 0, 0.4, 6]]], [0.5, 1.1, 1.8, 14]),
      },
    }),
    // Gleise: Hauptbahn kräftiger als Straßenbahn; im Tunnel gestrichelt und leise
    ebene("gleise-tunnel", "line", "roads", {
      filter: ["all", ["==", ["get", "kind"], "rail"], ["has", "is_tunnel"]],
      minzoom: 12,
      paint: { "line-color": p.gleis, "line-opacity": 0.45, "line-width": zoom(12, 0.6, 17, 2), "line-dasharray": [3, 2] },
    }),
    ebene("gleise", "line", "roads", {
      filter: ["all", ["==", ["get", "kind"], "rail"], ["!", ["has", "is_tunnel"]], ["!", genau("turntable", "abandoned", "disused", "construction")]],
      layout: { "line-join": "round" },
      paint: {
        "line-color": p.gleis,
        "line-width": breiteJe(["match", ["get", "kind_detail"]], [10, 12, 13, 17], [[["tram", "funicular", "narrow_gauge", "monorail"], [0.4, 0.5, 0.7, 1.6]]], [0.6, 0.9, 1.1, 2.6]),
        "line-opacity": ["match", ["get", "kind_detail"], ["tram"], 0.7, 1],
      },
    }),
    // Grenzen: Länder durchgezogen, Bundesländer gestrichelt, Kreise und Gemeinden nicht
    ebene("grenzen-land", "line", "boundaries", {
      filter: ["==", ["get", "kind_detail"], 4],
      paint: { "line-color": p.grenzeLand, "line-width": zoom(5, 0.6, 10, 1.2), "line-dasharray": [3, 2] },
    }),
    ebene("grenzen", "line", "boundaries", {
      filter: ["<=", ["get", "kind_detail"], 2],
      layout: { "line-join": "round" },
      paint: { "line-color": p.grenze, "line-width": zoom(5, 0.9, 10, 1.6) },
    }),
  ];
}

const halo = (farbe: string) => ({ "text-halo-color": farbe, "text-halo-width": 1.4, "text-halo-blur": 0.3 });

/** Namen: Gewässer, Straßen, Stadtteile, Orte, Nachbarländer. Die Fahrzeuge liegen darüber: Kein Name verdeckt einen Punkt. */
export function namen(p: Kartenfarben): LayerSpecification[] {
  return [
    ebene("namen-fluesse", "symbol", "water", {
      filter: ["all", ["==", ["geometry-type"], "LineString"], art("river", "canal")],
      minzoom: 12,
      layout: { "symbol-placement": "line", "text-field": NAME, "text-font": SCHRIFT.normal, "text-size": 12, "text-letter-spacing": 0.05, "symbol-spacing": 400 },
      paint: { "text-color": p.schriftWasser, ...halo(p.hofWasser) },
    }),
    ebene("namen-seen", "symbol", "water", {
      filter: ["all", ["==", ["geometry-type"], "Point"], art("lake", "water", "sea", "bay", "ocean", "reservoir")],
      minzoom: 6,
      layout: { "text-field": NAME, "text-font": SCHRIFT.normal, "text-size": zoom(6, 11, 12, 13), "text-max-width": 8 },
      paint: { "text-color": p.schriftWasser, ...halo(p.hofWasser) },
    }),
    ebene("namen-strassen", "symbol", "roads", {
      filter: art("highway", "major_road", "minor_road", "other"),
      minzoom: 13,
      layout: {
        "symbol-placement": "line", "symbol-sort-key": ["get", "min_zoom"], "text-field": NAME, "text-font": SCHRIFT.normal,
        "text-size": zoom(13, 10, 17, 13), "symbol-spacing": 300,
      },
      paint: { "text-color": p.schrift, ...halo(p.hof) },
    }),
    ebene("namen-stadtteile", "symbol", "places", {
      filter: art("neighbourhood", "macrohood"),
      minzoom: 11,
      layout: {
        "symbol-sort-key": ["coalesce", ["get", "sort_key"], ["get", "min_zoom"]], "text-field": NAME, "text-font": SCHRIFT.normal,
        "text-size": zoom(11, 11, 15, 13), "text-max-width": 7, "text-padding": 6,
      },
      paint: { "text-color": p.schrift, ...halo(p.hof) },
    }),
    ebene("namen-orte", "symbol", "places", {
      filter: ["==", ["get", "kind"], "locality"],
      layout: {
        "symbol-sort-key": ["coalesce", ["get", "sort_key"], ["get", "min_zoom"]],
        "text-field": NAME,
        "text-font": ["case", [">=", ["get", "population_rank"], 10], ["literal", SCHRIFT.mittel], ["literal", SCHRIFT.normal]],
        // Große Städte größer; Dörfer erst nah dran und klein
        "text-size": ["interpolate", ["linear"], ["zoom"],
          5, ["step", ["get", "population_rank"], 10, 10, 11, 12, 13],
          9, ["step", ["get", "population_rank"], 11, 9, 12, 11, 14],
          13, ["step", ["get", "population_rank"], 12, 9, 14, 11, 16]],
        "text-max-width": 8,
        "text-padding": ["interpolate", ["linear"], ["zoom"], 5, 4, 10, 8],
      },
      paint: { "text-color": ["step", ["get", "population_rank"], p.schrift, 10, p.schriftStark], ...halo(p.hof) },
    }),
    ebene("namen-laender", "symbol", "places", {
      filter: ["all", ["==", ["get", "kind"], "country"], ["!=", ["get", "name:de"], "Deutschland"]],
      maxzoom: 9,
      layout: { "text-field": NAME, "text-font": SCHRIFT.normal, "text-size": 12, "text-letter-spacing": 0.08, "text-transform": "uppercase" },
      paint: { "text-color": p.schrift, "text-opacity": 0.8, ...halo(p.hof) },
    }),
  ];
}
