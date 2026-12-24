import { describe, expect, it } from "vitest";
import { feedAdresse, linienAmHalt, linienfrage } from "./linien.ts";
import { teilweise } from "../../lib/testhilfe.ts";

const P = " %";

describe("Linien am Halt", () => {
  it("fragt den Halt an dem Tag", () => {
    expect(linienfrage("Kassel Hauptbahnhof", "2026-12-16")).toEqual({ von: "2026-12-16", bis: "2026-12-16", toleranz_min: 5,
      filter: [{ dimension: "bahnhof", operator: "ist", werte: ["Kassel Hauptbahnhof"] }] });
  });

  it("ordnet nach Pünktlichkeit (unpünktlichste oben), lässt Linien ohne Fahrt weg und nennt dünne Linien nicht als Schlagzeile", () => {
    const v = { linien: [
      { linie: "RT1 · KVG Tram", fahrten: 79, puenktlichkeit: 94.9 },
      { linie: "RE98 · HLB", fahrten: 10, puenktlichkeit: 70 },
      { linie: "ICE 50 · DB Fernverkehr", fahrten: 6, puenktlichkeit: 13 },
      { linie: "16 · KVG Bus", fahrten: 0, puenktlichkeit: null },
      { linie: "10 · KVG Bus", fahrten: 192, puenktlichkeit: 100 },
      { linie: "52 · HLB Hessenbus", fahrten: 40, puenktlichkeit: 83.9 },
      { linie: "52 · KVG Bus", fahrten: 12, puenktlich: 91, puenktlichkeit: 91 },
    ] };
    const z = { zeilen: [
      { wert: "RT1 · KVG Tram", mit_echtzeit: 79 }, { wert: "RE98 · HLB", mit_echtzeit: 10 }, { wert: "ICE 50 · DB Fernverkehr", mit_echtzeit: 6 },
      { wert: "10 · KVG Bus", mit_echtzeit: 4 }, { wert: "52 · HLB Hessenbus", mit_echtzeit: 112 }, { wert: "52 · KVG Bus", mit_echtzeit: 30 },
    ] };
    const { zeilen, satz } = linienAmHalt(teilweise(v), teilweise(z));
    // Geordnet nach Pünktlichkeit; Bus 10 (4 Meldungen) steht ohne Balken am Ende
    expect(zeilen.map((x) => [x.name, x.text, x.stufe])).toEqual([
      ["ICE 50", `13${P}`, "schlecht"], ["RE98", `70${P}`, "schlecht"],
      ["52 (HLB Hessenbus)", `84${P}`, "zaeh"], ["52 (KVG Bus)", `91${P}`, "gut"], ["RT1", `95${P}`, "gut"],
      ["10", "zu wenig Daten", undefined],
    ]);
    expect(zeilen[4].href).toBe("/linie/RT1%20%C2%B7%20KVG%20Tram");
    // ICE 50 hat nur 6 Meldungen (< 10): nicht als Schlagzeile, stattdessen RE98
    expect(satz).toBe(`Am wenigsten pünktlich war RE98 mit 70${P}.`);
    expect(linienAmHalt({ linien: [] }, null)).toEqual({ zeilen: [], satz: "" });
  });

  it("verweist auf den Feed der Aufzüge des Bahnhofs", () => {
    expect(feedAdresse("Kassel Hauptbahnhof")).toBe("/muster/anlagen/meldungen?bahnhof=Kassel+Hauptbahnhof&format=atom");
  });
});
