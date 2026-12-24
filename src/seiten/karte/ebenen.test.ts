import { describe, expect, it } from "vitest";
import { Kachelspeicher, angebot, ebenenAus, ebenenText, haltstufe } from "./ebenen.ts";
import { Flotte } from "./flotte.ts";
import { ausfallPunkte, haltePunkte } from "./grundkarte.ts";
import { mitServer } from "./suche.ts";
import { abfahrten, warnTitel } from "./worte.ts";
import { schriftAuf } from "./zeichner.ts";
import { teilweise } from "../../lib/testhilfe.ts";
import type { Fahrzeugkachel, Kartensuche, Tafelzeile } from "../../lib/antworten.ts";

describe("Ebenen", () => {
  it("stehen nur in der Adresse, wenn sie von der Vorgabe abweichen, und überleben den Weg hin und zurück", () => {
    expect(ebenenText(ebenenAus(undefined))).toBe("");
    expect(ebenenText(["warnungen", "halte"])).toBe("halte,warnungen");
    expect(ebenenAus("warnungen,quatsch,halte")).toEqual(["halte", "warnungen"]);
    expect(ebenenText([])).toBe("keine");
    expect(ebenenAus("keine")).toEqual([]);
  });

  it("bietet nur an, was der Server liefert", () => {
    expect(angebot({ halte: [{ ab_zoom: 10, kachel_zoom: 8 }], aufzuege: true })).toEqual(["halte", "aufzuege"]);
    expect(angebot(null)).toEqual(["warnungen"]); // ältere Server
  });

  it("nimmt für die Halte die letzte Stufe, die der Zoom erreicht", () => {
    const stufen = [{ ab_zoom: 10, kachel_zoom: 8 }, { ab_zoom: 13, kachel_zoom: 12 }];
    expect([9.9, 10, 13.2].map((z) => haltstufe(stufen, z)?.kachel_zoom)).toEqual([undefined, 8, 12]);
  });

  it("zeigt bei einem Ausfall die übrigen Kacheln und die alte Antwort, und sagt, dass etwas fehlt", async () => {
    let t = 0, kaputt = false;
    const geholt: string[] = [];
    const s = new Kachelspeicher(async (k) => { geholt.push(k); if (kaputt || k === "c") throw new Error("weg"); return k + t; }, 100, () => t);
    expect(await s.lade(["a", "b"])).toEqual(["a0", "b0"]);
    expect(s.fehlt).toBe(false);
    t = 50;
    expect(await s.lade(["a", "c"])).toEqual(["a0"]);
    expect(s.fehlt).toBe(true);
    expect(geholt).toEqual(["a", "b", "c"]); // a war noch frisch
    t = 200; kaputt = true;
    expect(await s.lade(["a"])).toEqual(["a0"]);
    await expect(s.lade(["c"])).rejects.toThrow("weg");
  });
});

it("lässt mit gewählter Linie nur ihre Fahrzeuge antippen", () => {
  const f = new Flotte();
  const fahrzeug = (id: string, lon: number) => ({ id, linie: id, art: "Bus", klasse: "bus", ziel: "X", betreiber: "", echtzeit: true, verspaetung: 0, lon, lat: 50, ende: false, beine: [] });
  f.uebernehme([{ kachel: "k", daten: teilweise<Fahrzeugkachel>({ stand: 1, naechster: 31, fahrzeuge: [fahrzeug("a", 7), fahrzeug("b", 7.0001)], zellen: [], halte: {}, wege: {} }) }], 1000);
  const b = f.fahrzeuge.get("b")!;
  expect(f.naechstes(b.x, b.y, 1)?.id).toBe("b");
  f.zeigeNur(new Set(["a"]));
  expect(f.naechstes(b.x, b.y, 1)?.id).toBe("a");
  expect(f.nahe(b.x, b.y, 1).map((x) => x.id)).toEqual(["a"]);
});

it("lässt auf der Karte die Stadt weg, die vor fast jedem Halt steht, außer beim Bahnhof", () => {
  const halte = [...Array.from({ length: 12 }, (_, i) => `Köln Platz ${i}`), "Köln Hbf", "Hürth, Mitte", "Frechen, Rathaus"].map((name) => ({ name, lon: 7, lat: 51, k: 1 }));
  const kurz = haltePunkte(halte).features.map((f) => f.properties!.kurz);
  expect([kurz[0], ...kurz.slice(12)]).toEqual(["Platz 0", "Köln Hbf", "Mitte", "Rathaus"]);
  expect(haltePunkte(halte.slice(9)).features[0].properties!.kurz).toBe("Köln Platz 9");
});

it("wiegt Ausfälle daran, wie viel dort sonst fährt", () => {
  const p = ausfallPunkte([{ name: "a", lon: 7, lat: 51, n: 13, von: 125 }, { name: "b", lon: 7, lat: 51, n: 2, von: 2 }, { name: "kaum", lon: 7, lat: 51, n: 2, von: 40 }, { name: "alt", lon: 7, lat: 51, n: 1 }]).features.map((f) => f.properties!);
  expect(p.map((x) => [x.anteil, x.ganz, x.text])).toEqual([[0.104, false, "13 von 125 Abfahrten fallen aus"], [1, true, "2 von 2 Abfahrten fallen aus"], [0.25, false, ""]]);
});

describe("Worte", () => {
  it("schreibt Warnungen, wie man sie liest", () => {
    expect(warnTitel("Amtliche WARNUNG vor SCHWEREN STURMBÖEN")).toBe("Warnung vor schweren Sturmböen");
    expect(warnTitel("Amtliche UNWETTERWARNUNG vor ERGIEBIGEM DAUERREGEN")).toBe("Unwetterwarnung vor ergiebigem Dauerregen");
    expect(warnTitel("Vorwarnung Hochwassergefahr")).toBe("Vorwarnung Hochwassergefahr");
  });

  it("ordnet Abfahrten danach, wann sie wirklich fahren, und lässt weg, was schon weg ist", () => {
    const z = (soll: string, ist: string | undefined, linie: string, rest: Partial<Tafelzeile> = {}): Tafelzeile => ({ soll: `2026-12-15T${soll}:00+01:00`, ist: ist && `2026-12-15T${ist}:00+01:00`, verspaetung_min: ist ? 5 : undefined, linie, verkehr: "bus", richtung: "Z", ueber: [], steig: "", status: "planmäßig", ...rest });
    const l = abfahrten([z("08:00", "08:20", "1"), z("08:10", undefined, "2", { status: "ohne_echtzeit" }), z("07:50", undefined, "3"), z("08:05", undefined, "4", { status: "ausgefallen", gleis: "7" })], Date.parse("2026-12-15T08:02:00+01:00") / 1000);
    expect(l.map((x) => [x.linie, x.plan, x.erwartet, x.hinweis])).toEqual([["Bus 4", "08:05", "", "fällt aus"], ["Bus 2", "08:10", "", ""], ["Bus 1", "08:00", "08:20", ""]]);
  });

  it("nennt den Ort eines Halts nur, wenn sein Name ihn nicht sagt", () => {
    const d = teilweise<Kartensuche>({ halte: [{ id: "1", name: "Köln Neumarkt", ort: "Köln", lon: 7, lat: 51 }, { id: "2", name: "Neumarkt", ort: "Bielefeld", lon: 8, lat: 52 }], linien: [{ linie: "16", betreiber: "KVB", linie_seite: "16 · KVB", art: "Straßenbahn", klasse: "stadtbahn", lon: 7, lat: 51 }] });
    const g = mitServer([], d);
    expect(g[0].eintraege.map((e) => e.zusatz)).toEqual([undefined, "Bielefeld"]);
    expect(g[1].eintraege[0]).toMatchObject({ name: "Tram 16", linieSeite: "16 · KVB" });
    const re5 = teilweise<Kartensuche>({ halte: [], linien: [{ linie: "RE5", klasse: "zug", linie_seite: "Ost", rahmen: [13, 52, 14, 54] }, { linie: "RE5", klasse: "zug", linie_seite: "West", rahmen: [6, 50, 8, 52] }] });
    expect(mitServer([], re5, { lng: 7, lat: 51 })[0].eintraege.map((e) => e.linieSeite)).toEqual(["West", "Ost"]);
  });
});

it("schreibt schwarz auf Gelb und weiß auf Dunkelrot", () => {
  expect(schriftAuf([0.98, 0.83, 0.11])[0]).toBeLessThan(0.2);
  expect(schriftAuf([0.5, 0.05, 0.05])[0]).toBe(1);
});
