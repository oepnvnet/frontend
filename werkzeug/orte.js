// Baut die Orte für die Suche auf der Karte: src/seiten/karte/orte.json, jeder Ort ab EINWOHNER_MIN Einwohnern mit
// seiner Lage, die großen zuerst. Die Suche findet so Orte überall, auch wo noch keine Kachel geladen ist.
//
// Quelle sind die Verwaltungsgebiete 1:250 000 des Bundesamts für Kartographie und Geodäsie (VG250 und VG250-EW,
// © GeoBasis-DE / BKG, Datenlizenz Deutschland Namensnennung 2.0).
//
//   node werkzeug/orte.js [Ordner für die geladenen Rohdaten]

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const ABLAGE = process.argv[2] ?? join(import.meta.dirname, "kartengrund");
const ZIEL = join(import.meta.dirname, "..", "src", "seiten", "karte", "orte.json");
const WFS = (dienst, typ, felder, wgs = true) => `https://sgx.geodatenzentrum.de/${dienst}?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature`
  + `&TYPENAMES=${typ}&OUTPUTFORMAT=application/json&PROPERTYNAME=${felder}` + (wgs ? "&SRSNAME=EPSG:4326" : "");
const QUELLEN = {
  pk: WFS("wfs_vg250", "vg250:vg250_pk", "ars,gen,geom"),
  gem: WFS("wfs_vg250-ew", "vg250-ew:vg250_gem", "ars,gen,ewz,gf", false),
};
// Stellen nach dem Komma (etwa 100 m)
const STELLEN = 3;
// Orte ab so vielen Einwohnern findet die Suche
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

const runde = (z) => Math.round(z * 10 ** STELLEN) / 10 ** STELLEN;

const einwohner = new Map();
for (const f of await lade("gem")) {
  if (f.properties.gf === 4 || f.properties.gf === 9) einwohner.set(f.properties.ars, Math.max(einwohner.get(f.properties.ars) ?? 0, f.properties.ewz ?? 0));
}
const orte = (await lade("pk"))
  .map((f) => [f.properties.gen, runde(f.geometry.coordinates[0]), runde(f.geometry.coordinates[1]), einwohner.get(f.properties.ars) ?? 0])
  .filter((o) => o[3] >= EINWOHNER_MIN)
  .sort((a, b) => b[3] - a[3]);

const datei = {
  quelle: "© GeoBasis-DE / BKG (2026), dl-de/by-2-0",
  // [Name, Länge, Breite, Einwohner], die großen zuerst
  orte,
};
writeFileSync(ZIEL, JSON.stringify(datei));
console.log(`${ZIEL}: ${orte.length} Orte, ${(JSON.stringify(datei).length / 1024).toFixed(0)} KB`);
