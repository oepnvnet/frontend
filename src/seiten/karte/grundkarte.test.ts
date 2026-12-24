// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { validateStyleMin } from "@maplibre/maplibre-gl-style-spec";
import { kartenfarben, stil } from "./grundkarte.ts";
import { GLYPHEN, SCHRIFT } from "./grund/ebenen.ts";
import { helligkeit, mische } from "./grund/mischen.ts";
import { existsSync } from "node:fs";
import type { LayerSpecification, LineLayerSpecification, StyleSpecification } from "@maplibre/maplibre-gl-style-spec";

// Die Farben von @oepnvnet/style (grund.css), hell und dunkel
const HELL = { grund: "#ffffff", flaeche: "#efefec", tinte: "#161616", tinte2: "#5e5e5e", tinte3: "#8f8f8f", linie: "#dedede", linie2: "#bdbdbd", gut: "#2f9a66", zaeh: "#e0a81a", schlecht: "#d8352c", gelb: "#fbd41d" };
const DUNKEL = { grund: "#141414", flaeche: "#262626", tinte: "#f3f3f3", tinte2: "#a6a6a6", tinte3: "#7c7c7c", linie: "#303030", linie2: "#4d4d4d", gut: "#4cc38a", zaeh: "#fbd41d", schlecht: "#ff6a5e", gelb: "#fbd41d" };
const KACHELN = "pmtiles://https://oepnv.net/kartengrund/deutschland-20261217.pmtiles";

const saettigung = (farbe: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(farbe.slice(i, i + 2), 16) / 255);
  const hoch = Math.max(r, g, b), tief = Math.min(r, g, b);
  return hoch === 0 ? 0 : (hoch - tief) / hoch;
};
const filter = (l: LayerSpecification) => ("filter" in l ? l.filter : undefined);
const strichelung = (l: LayerSpecification) => (l.paint as LineLayerSpecification["paint"])!["line-dasharray"];
const ids = (s: StyleSpecification) => s.layers.map((l) => l.id);

describe("Kartengrund", () => {
  it("ist ein gültiger Stil für MapLibre, hell und dunkel, mit und ohne Kacheln", () => {
    for (const f of [HELL, DUNKEL]) {
      for (const k of [KACHELN, null]) expect(validateStyleMin(stil(k, f)).map((e) => e.message)).toEqual([]);
    }
  });

  it("fragt nur oepnv.net: Kacheln aus der eigenen Datei, Schrift von der Seite, kein Sprite", () => {
    const s = stil(KACHELN, HELL);
    expect(s.sources.grund).toEqual({ type: "vector", url: KACHELN });
    expect(s.glyphs).toBe(location.origin + "/assets/kartenschrift-1/{fontstack}/{range}.pbf");
    expect(s.sprite).toBeUndefined();
    // Jede Schrift, die eine Ebene nennt, liegt bei der Seite
    const schriften = new Set(JSON.stringify(s.layers).match(/Poppins-[A-Za-z]+/g));
    expect([...schriften].sort()).toEqual([...SCHRIFT.mittel, ...SCHRIFT.normal].sort());
    for (const n of schriften) expect(existsSync(`public${GLYPHEN.replace("{fontstack}", n).replace("{range}", "0-255")}`)).toBe(true);
  });

  it("legt die Fahrt des gewählten Fahrzeugs über Straßen und Gleise und die Namen über alles außer Kreuzen und Fahrzeugen", () => {
    const reihe = ids(stil(KACHELN, HELL));
    const wo = (id: string) => reihe.indexOf(id);
    for (const unten of ["autobahnen", "hauptstrassen", "gleise", "grenzen", "wege"]) expect(wo(unten)).toBeLessThan(wo("fahrt-vor"));
    expect(wo("halte")).toBeLessThan(wo("namen-orte"));
    // Nur das Kreuz an einem ausgelassenen Halt liegt darüber; die Fahrzeuge kommen als eigene Ebene zuletzt dazu (kartenbild.ts)
    expect(reihe.at(-1)).toBe("halte-aus");
    expect(reihe.at(-2)).toMatch(/^namen-/);
  });

  it("zeichnet Luftlinien gestrichelt, auch in der Fahrt des gewählten Fahrzeugs", () => {
    const s = stil(KACHELN, HELL);
    const luft = s.layers.filter((l) => JSON.stringify(filter(l) ?? "").includes("luftlinie") && !JSON.stringify(filter(l)).includes('["!"'));
    expect(luft.map((l) => l.id).sort()).toEqual(["fahrt-luftlinie", "luftlinien"]);
    for (const l of luft) expect(strichelung(l)).toBeTruthy();
    for (const id of ["wege", "fahrt-vor", "fahrt-hinter"]) expect(strichelung(s.layers.find((l) => l.id === id)!)).toBeUndefined();
  });

  it("bleibt ohne Kacheln eine ruhige Fläche mit den Fahrten darauf", () => {
    const s = stil(null, HELL);
    expect(Object.keys(s.sources)).not.toContain("grund");
    expect(s.layers.every((l) => !("source" in l) || l.source !== "grund")).toBe(true);
    expect(ids(s)).toEqual(expect.arrayContaining(["grund", "wege", "fahrt-vor", "halte"]));
  });

  it("ist ruhig: keine Farbe des Grunds so kräftig wie die Punkte der Fahrzeuge", () => {
    for (const f of [HELL, DUNKEL]) {
      const p = kartenfarben(f);
      const punkte = Math.min(...[f.gut, f.zaeh, f.schlecht].map(saettigung));
      for (const [name, farbe] of Object.entries(p)) expect(saettigung(farbe), name).toBeLessThan(punkte / 2);
    }
  });

  it("folgt dem Modus der Seite: dunkles Land im dunklen Modus, Wasser und Wald vom Land unterscheidbar", () => {
    const hell = kartenfarben(HELL), dunkel = kartenfarben(DUNKEL);
    expect(helligkeit(hell.land)).toBeGreaterThan(0.8);
    expect(helligkeit(dunkel.land)).toBeLessThan(0.05);
    for (const p of [hell, dunkel]) {
      expect(p.wasser).not.toBe(p.land);
      expect(p.wald).not.toBe(p.land);
      // Gleise kräftiger als Straßen weit draußen: Auf ihnen fahren die Züge
      expect(Math.abs(helligkeit(p.gleis) - helligkeit(p.land))).toBeGreaterThan(Math.abs(helligkeit(p.hauptstrasseFern) - helligkeit(p.land)));
    }
  });
});

describe("mische", () => {
  it("mischt wie color-mix in sRGB", () => {
    expect(mische("#ffffff", "#000000", 0.5)).toBe("#808080");
    expect(mische("#fff", "#161616", 0)).toBe("#ffffff");
    expect(mische("rgb(0, 0, 0)", "#ff0000", 1)).toBe("#ff0000");
  });
});
