// Die Grundkarte: Deutschland mit seinen Ländern auf ruhigem Grund, die Wege, auf denen gerade gefahren wird, Zahlen
// je Zelle, wo Fahrzeuge nur gezählt werden, und die Fahrt des gewählten Fahrzeugs. Alles aus eigenen Daten, ohne
// Kacheldienst; Farben aus den Farben der Seite (hell und dunkel).

import { breiteAus, laengeAus } from "./kacheln.js";

/** Farben der Seite, aus den CSS-Variablen von @oepnvnet/style gelesen. */
export function farbenDerSeite(element = document.documentElement) {
  const s = getComputedStyle(element);
  const v = (n) => s.getPropertyValue(n).trim();
  return {
    grund: v("--grund") || "#ffffff", flaeche: v("--flaeche") || "#efefec", tinte: v("--tinte") || "#161616",
    tinte2: v("--tinte-2") || "#5e5e5e", tinte3: v("--tinte-3") || "#8f8f8f", linie: v("--linie") || "#dedede", linie2: v("--linie-2") || "#bdbdbd",
    gut: v("--f-gut") || "#2f9a66", zaeh: v("--f-zaeh") || "#e0a81a", schlecht: v("--f-schlecht") || "#d8352c", gelb: v("--gelb") || "#fbd41d",
  };
}

/** Die Länder aus grund.json als GeoJSON. */
export function laenderGeoJSON(grund) {
  return {
    type: "FeatureCollection",
    features: grund.laender.map((l) => ({ type: "Feature", properties: { name: l.name }, geometry: { type: "MultiPolygon", coordinates: l.flaechen } })),
  };
}

const leer = () => ({ type: "FeatureCollection", features: [] });

/** Ein Weg (Mercator-Punkte) als Linie in Länge und Breite. */
export const linieAus = (punkte) => {
  const koordinaten = [];
  for (let i = 0; i < punkte.length; i += 2) koordinaten.push([laengeAus(punkte[i]), breiteAus(punkte[i + 1])]);
  return koordinaten;
};

/** Der Stil für MapLibre: kein Kacheldienst, keine Schriften von außen. */
export function stil(grund, f) {
  return {
    version: 8,
    sources: {
      laender: { type: "geojson", data: laenderGeoJSON(grund), tolerance: 0.3 },
      wege: { type: "geojson", data: leer(), tolerance: 0.5 },
      zellen: { type: "geojson", data: leer() },
      fahrt: { type: "geojson", data: leer(), tolerance: 0.2 },
      halte: { type: "geojson", data: leer() },
    },
    layers: [
      { id: "grund", type: "background", paint: { "background-color": f.flaeche } },
      { id: "land", type: "fill", source: "laender", paint: { "fill-color": f.grund, "fill-antialias": false } },
      { id: "grenzen", type: "line", source: "laender", paint: { "line-color": f.linie, "line-width": ["interpolate", ["linear"], ["zoom"], 4, 0.8, 10, 1.5] } },
      // Wege, auf denen gerade jemand fährt: zart, damit die Fahrzeuge vorn stehen. Luftlinien gestrichelt.
      {
        id: "wege", type: "line", source: "wege", filter: ["!=", ["get", "art"], "luftlinie"],
        layout: { "line-cap": "round", "line-join": "round" },
        paint: { "line-color": f.linie2, "line-opacity": ["interpolate", ["linear"], ["zoom"], 5, 0.55, 12, 0.9], "line-width": ["interpolate", ["linear"], ["zoom"], 5, 0.6, 9, 1.2, 14, 2.5] },
      },
      {
        id: "luftlinien", type: "line", source: "wege", filter: ["==", ["get", "art"], "luftlinie"],
        paint: { "line-color": f.linie2, "line-opacity": 0.6, "line-width": 1, "line-dasharray": [2, 3] },
      },
      // Wo Fahrzeuge bei diesem Zoom nur gezählt werden: ein Fleck je Zelle, größer mit mehr Fahrzeugen
      {
        id: "zellen", type: "circle", source: "zellen",
        paint: {
          "circle-color": f.tinte3, "circle-opacity": 0.13, "circle-stroke-width": 0, "circle-blur": 0.15,
          "circle-radius": ["interpolate", ["linear"], ["zoom"], 5, ["*", 0.7, ["sqrt", ["get", "n"]]], 10, ["*", 1.8, ["sqrt", ["get", "n"]]]],
        },
      },
      // Die Fahrt des gewählten Fahrzeugs: vor ihm kräftig, hinter ihm leise
      { id: "fahrt-hinter", type: "line", source: "fahrt", filter: ["==", ["get", "teil"], "hinter"], layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": f.tinte3, "line-width": 3, "line-opacity": 0.7 } },
      { id: "fahrt-vor", type: "line", source: "fahrt", filter: ["==", ["get", "teil"], "vor"], layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": f.tinte, "line-width": 3.5 } },
      {
        id: "halte", type: "circle", source: "halte",
        paint: { "circle-color": f.grund, "circle-radius": 4, "circle-stroke-color": ["case", ["get", "vorbei"], f.tinte3, f.tinte], "circle-stroke-width": 2 },
      },
    ],
  };
}

/** Setzt die Farben eines laufenden Stils neu, etwa nach dem Wechsel zwischen hell und dunkel. */
export function faerbe(karte, f) {
  const setze = (ebene, eigenschaft, wert) => karte.getLayer(ebene) && karte.setPaintProperty(ebene, eigenschaft, wert);
  setze("grund", "background-color", f.flaeche);
  setze("land", "fill-color", f.grund);
  setze("grenzen", "line-color", f.linie);
  setze("wege", "line-color", f.linie2);
  setze("luftlinien", "line-color", f.linie2);
  setze("zellen", "circle-color", f.tinte3);
  setze("fahrt-hinter", "line-color", f.tinte3);
  setze("fahrt-vor", "line-color", f.tinte);
  setze("halte", "circle-color", f.grund);
  setze("halte", "circle-stroke-color", ["case", ["get", "vorbei"], f.tinte3, f.tinte]);
}

/** Die Wege der Flotte als GeoJSON (ein Feature je Weg). */
export function wegeGeoJSON(wege) {
  const features = [];
  for (const [k, w] of wege) features.push({ type: "Feature", id: features.length, properties: { k, art: w.art ?? "gleis" }, geometry: { type: "LineString", coordinates: linieAus(w.punkte) } });
  return { type: "FeatureCollection", features };
}

/** Zellen als Punkte, nur mit den gezeigten Klassen. */
export function zellenGeoJSON(zellen, klassen) {
  const features = [];
  for (const z of zellen) {
    const n = z.klassen ? klassen.reduce((s, k) => s + (z.klassen[k] ?? 0), 0) : z.n;
    if (n > 0) features.push({ type: "Feature", properties: { n }, geometry: { type: "Point", coordinates: [z.lon, z.lat] } });
  }
  return { type: "FeatureCollection", features };
}

/**
 * Ortsnamen je Zoom: ab wie vielen Einwohnern ein Ort einen Namen trägt. Bei Gedränge gewinnt der größere Ort.
 * Gibt die Liste [{ name, x, y }] in Bildpunkten zurück; projiziere(lon, lat) → [x, y].
 */
export function ortsnamen(orte, zoom, breite, hoehe, projiziere, { schrift = 13, frei = [] } = {}) {
  const ab = zoom < 5.5 ? 900000 : zoom < 6.3 ? 250000 : zoom < 7 ? 100000 : zoom < 8 ? 40000 : zoom < 9 ? 15000 : zoom < 10 ? 8000 : 4000;
  const belegt = [...frei];
  const liste = [];
  const zeichenbreite = schrift * 0.6;
  for (const [name, lon, lat, einwohner] of orte) {
    if (einwohner < ab) break; // orte ist nach Einwohnern sortiert
    const [x, y] = projiziere(lon, lat);
    if (x < -50 || y < -20 || x > breite + 50 || y > hoehe + 20) continue;
    const w = name.length * zeichenbreite;
    const kasten = [x - w / 2 - 6, y - schrift / 2 - 4, x + w / 2 + 6, y + schrift / 2 + 4];
    if (kasten[0] < 4 || kasten[2] > breite - 4 || kasten[1] < 4 || kasten[3] > hoehe - 4) continue;
    if (belegt.some((b) => b[0] < kasten[2] && b[2] > kasten[0] && b[1] < kasten[3] && b[3] > kasten[1])) continue;
    belegt.push(kasten);
    liste.push({ name, x, y, gross: einwohner >= 500000 });
    if (liste.length >= 80) break;
  }
  return liste;
}
