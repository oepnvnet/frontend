// Baut den Grund der Karte: src/seiten/karte/grund.json, die Länder als Flächen und die Orte mit ihren Einwohnern.
//
// Quelle sind die Verwaltungsgebiete 1:250 000 des Bundesamts für Kartographie und Geodäsie (VG250 und VG250-EW,
// © GeoBasis-DE / BKG, Datenlizenz Deutschland Namensnennung 2.0). Die Karte braucht so keinen fremden Kacheldienst:
// Der Browser lädt nur diese Datei von oepnv.net.
//
//   node werkzeug/kartengrund.js [Ordner für die geladenen Rohdaten]

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const ABLAGE = process.argv[2] ?? join(import.meta.dirname, "kartengrund");
const ZIEL = join(import.meta.dirname, "..", "src", "seiten", "karte", "grund.json");
const WFS = (dienst, typ, felder, wgs = true) => `https://sgx.geodatenzentrum.de/${dienst}?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature`
  + `&TYPENAMES=${typ}&OUTPUTFORMAT=application/json&PROPERTYNAME=${felder}` + (wgs ? "&SRSNAME=EPSG:4326" : "");
const QUELLEN = {
  lan: WFS("wfs_vg250", "vg250:vg250_lan", "gen,gf,geom"),
  pk: WFS("wfs_vg250", "vg250:vg250_pk", "ars,gen,geom"),
  gem: WFS("wfs_vg250-ew", "vg250-ew:vg250_gem", "ars,gen,ewz,gf", false),
};
// Größte Abweichung beim Vereinfachen der Grenzen in Grad (etwa 450 m in Nord-Süd-Richtung; Grenzen sind nur Hintergrund) und Stellen nach dem Komma
const GROB = 0.004, STELLEN = 3;
// Orte ab so vielen Einwohnern tragen einen Namen auf der Karte
const EINWOHNER_MIN = 4000;

async function lade(name) {
  const datei = join(ABLAGE, name + ".json");
  if (!existsSync(datei)) {
    mkdirSync(ABLAGE, { recursive: true });
    const antwort = await fetch(QUELLEN[name], { headers: { "User-Agent": "oepnv-frontend-build" } });
    if (!antwort.ok) throw new Error(`${name}: ${antwort.status} von ${QUELLEN[name]}`);
    writeFileSync(datei, await antwort.text());
  }
  return JSON.parse(readFileSync(datei, "utf8")).features;
}

function vereinfache(p, grenze) {
  // Douglas-Peucker ohne Rekursion, damit lange Küsten nicht den Stapel sprengen
  const behalten = new Uint8Array(p.length);
  behalten[0] = behalten[p.length - 1] = 1;
  const stapel = [[0, p.length - 1]];
  while (stapel.length) {
    const [i, j] = stapel.pop();
    const [ax, ay] = p[i], [bx, by] = p[j];
    const dx = bx - ax, dy = by - ay, l = Math.hypot(dx, dy) || 1e-12;
    let weit = 0, wo = -1;
    for (let k = i + 1; k < j; k++) {
      const d = Math.abs(dy * (p[k][0] - ax) - dx * (p[k][1] - ay)) / l;
      if (d > weit) { weit = d; wo = k; }
    }
    if (weit > grenze) { behalten[wo] = 1; stapel.push([i, wo], [wo, j]); }
  }
  return p.filter((_, k) => behalten[k]);
}

// Ein geschlossener Ring hat gleichen Anfang und gleiches Ende: an seinem fernsten Punkt teilen, sonst fiele alles weg
function vereinfacheRing(r, grenze) {
  let weit = 0, wo = 1;
  r.forEach(([x, y], i) => { const d = Math.hypot(x - r[0][0], y - r[0][1]); if (d > weit) { weit = d; wo = i; } });
  return [...vereinfache(r.slice(0, wo + 1), grenze).slice(0, -1), ...vereinfache(r.slice(wo), grenze)];
}

const runde = (z) => Math.round(z * 10 ** STELLEN) / 10 ** STELLEN;
const flaeche = (r) => Math.abs(r.reduce((s, [x, y], i) => { const [u, v] = r[(i + 1) % r.length]; return s + x * v - u * y; }, 0)) / 2;

const laender = new Map();
for (const f of await lade("lan")) {
  if (f.properties.gf !== 4) continue; // Landfläche, ohne Küstengewässer
  const g = f.geometry;
  const vielecke = g.type === "MultiPolygon" ? g.coordinates : [g.coordinates];
  const liste = laender.get(f.properties.gen) ?? [];
  for (const v of vielecke) {
    const ringe = v.map((r) => vereinfacheRing(r, GROB).map(([x, y]) => [runde(x), runde(y)])).filter((r) => r.length >= 4);
    // Winzige Inseln und Splitter fallen weg, sie sind bei keinem Maßstab der Karte zu sehen
    if (ringe.length && flaeche(ringe[0]) > 1e-4) liste.push(ringe);
  }
  laender.set(f.properties.gen, liste);
}

const einwohner = new Map();
for (const f of await lade("gem")) {
  if (f.properties.gf === 4 || f.properties.gf === 9) einwohner.set(f.properties.ars, Math.max(einwohner.get(f.properties.ars) ?? 0, f.properties.ewz ?? 0));
}
const orte = (await lade("pk"))
  .map((f) => [f.properties.gen, runde(f.geometry.coordinates[0]), runde(f.geometry.coordinates[1]), einwohner.get(f.properties.ars) ?? 0])
  .filter((o) => o[3] >= EINWOHNER_MIN)
  .sort((a, b) => b[3] - a[3]);

const grund = {
  quelle: "© GeoBasis-DE / BKG (2026), dl-de/by-2-0",
  laender: [...laender].map(([name, flaechen]) => ({ name, flaechen })),
  // [Name, Länge, Breite, Einwohner], die großen zuerst
  orte,
};
writeFileSync(ZIEL, JSON.stringify(grund));
console.log(`${ZIEL}: ${laender.size} Länder, ${orte.length} Orte, ${(JSON.stringify(grund).length / 1024).toFixed(0)} KB`);
