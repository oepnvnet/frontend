import { describe, expect, it } from "vitest";
import { feedAdresse, linienAmHalt, linienfrage } from "./linien.js";

const P = " %";

describe("Linien am Halt", () => {
  it("fragt den Halt an dem Tag", () => {
    expect(linienfrage("Kassel Hauptbahnhof", "2026-12-16")).toEqual({ von: "2026-12-16", bis: "2026-12-16", toleranz_min: 5,
      filter: [{ dimension: "bahnhof", operator: "ist", werte: ["Kassel Hauptbahnhof"] }] });
  });

  it("behält die Folge des Servers, lässt Linien ohne Fahrt weg und führt jede Linie zu ihrer Seite", () => {
    const v = { linien: [
      { linie: "RT1 · KVG Tram", fahrten: 79, puenktlichkeit: 94.9 },
      { linie: "RE98 · HLB", fahrten: 10, puenktlichkeit: 70 },
      { linie: "16 · KVG Bus", fahrten: 0, puenktlichkeit: null },
      { linie: "10 · KVG Bus", fahrten: 192, puenktlichkeit: 100 },
      { linie: "52 · HLB Hessenbus", fahrten: 40, puenktlichkeit: 83.9 },
      { linie: "52 · KVG Bus", fahrten: 12, puenktlich: 91, puenktlichkeit: 91 },
    ] };
    const z = { zeilen: [
      { wert: "RT1 · KVG Tram", mit_echtzeit: 79 }, { wert: "RE98 · HLB", mit_echtzeit: 10 }, { wert: "10 · KVG Bus", mit_echtzeit: 4 },
      { wert: "52 · HLB Hessenbus", mit_echtzeit: 112 }, { wert: "52 · KVG Bus", mit_echtzeit: 30 },
    ] };
    const { zeilen, satz } = linienAmHalt(v, z);
    // Vier Halte mit Echtzeit sagen nichts: der Bus 10 steht ohne Balken am Ende, nicht mit 100 % oben
    expect(zeilen.map((x) => [x.name, x.text, x.stufe])).toEqual([
      ["RT1", `95${P}`, "gut"], ["RE98", `70${P}`, "schlecht"],
      ["52 (HLB Hessenbus)", `84${P}`, "zaeh"], ["52 (KVG Bus)", `91${P}`, "gut"], ["10", "kaum Echtzeit", undefined],
    ]);
    expect(zeilen[0].href).toBe("/linie/RT1%20%C2%B7%20KVG%20Tram");
    expect(satz).toBe(`5 Linien hielten hier, Züge zuerst. Am wenigsten pünktlich war RE98 mit 70${P}.`);
    expect(linienAmHalt({ linien: [] }, null)).toEqual({ zeilen: [], satz: "" });
  });

  it("verweist auf den Feed der Aufzüge des Bahnhofs", () => {
    expect(feedAdresse("Kassel Hauptbahnhof")).toBe("/muster/anlagen/meldungen?bahnhof=Kassel+Hauptbahnhof&format=atom");
  });
});
