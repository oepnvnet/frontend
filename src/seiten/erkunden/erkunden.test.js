import { describe, expect, it } from "vitest";
import { gleisPasst, gleisSatz, kartenOrte, kopfsatz, nebensatz } from "./erkunden.js";

// Aus POST /erkunden/abfrage, ICE vom 10. bis 16.12.2026, gekürzt
const ICE = { halte: 44150, kacheln: [{ kennzahl: "puenktlichkeit", wert: 66.7 }, { kennzahl: "mittel", wert: 8.5 }, { kennzahl: "ausfall", wert: 2.2 }, { kennzahl: "halte", wert: 44150 }, { kennzahl: "echtzeitanteil", wert: 98.7 }] };
const text = (teile) => teile.map(([t]) => t).join("");

describe("Erkunden", () => {
  it("sagt die gewählte Kennzahl in der Überschrift", () => {
    const k = kopfsatz(ICE, "puenktlichkeit", 5);
    expect(k.vorne + k.zahl + k.hinten).toBe("66,7 % der Halte waren höchstens 5 Minuten verspätet.");
    expect(k.stufe).toBe("schlecht");
    const m = kopfsatz(ICE, "mittel", 5);
    expect(m.vorne + m.zahl + m.hinten).toBe("Im Mittel kamen Bus und Bahn 8,5 Minuten später an.");
    expect(kopfsatz({ kacheln: [{ kennzahl: "puenktlichkeit", wert: null }] }, "puenktlichkeit", 5)).toBeNull();
  });

  it("nennt die übrigen Kennzahlen, ohne die gewählte zu wiederholen", () => {
    expect(text(nebensatz(ICE, "puenktlichkeit"))).toBe("44.150 Halte, für 98,7 % davon gab es Echtzeit. Im Mittel 8,5 Minuten Verspätung. 2,2 % der Halte fielen aus.");
    expect(text(nebensatz(ICE, "mittel"))).not.toContain("Im Mittel");
  });

  it("zeigt auf der Karte je Name einen Bahnhof in Deutschland", () => {
    const orte = kartenOrte({ bahnhoefe: [
      { name: "Pasing", lat: 48.15, lon: 11.46, kennzahl: 80, halte: 100 },
      { name: "Pasing", lat: 48.14, lon: 11.45, kennzahl: 70, halte: 300 },
      { name: "Amsterdam Centraal", lat: 52.379, lon: 4.9, kennzahl: 60, halte: 500 },
      { name: "Wien Hbf", lat: 48.18, lon: 16.37, kennzahl: 60, halte: 500 },
    ] });
    expect(orte.map((o) => [o.name, o.anteil])).toEqual([["Pasing", 70]]);
  });

  it("zeigt Gleiswechsel nur, wenn sie zur Auswahl passen", () => {
    expect(gleisPasst([])).toBe(true);
    expect(gleisPasst([{ dimension: "bahnhof", operator: "ist", werte: ["Köln Hbf"] }])).toBe(true);
    expect(gleisPasst([{ dimension: "gattung", operator: "ist", werte: ["ICE"] }])).toBe(false);
    const g = { gefunden: true, halte: 572466, wechsel: 17108, prozent: 2.988, bahnhoefe: [{ bahnhof: "Ohlsdorf", prozent: 43.6 }, { bahnhof: "Mühldorf (Oberbay)", prozent: 81.46 }] };
    expect(gleisSatz(g)).toBe("3,0 % der Züge hielten an einem anderen Gleis als geplant, am häufigsten in Mühldorf (Oberbay) mit 81 %.");
    expect(gleisSatz(g, "Köln Hbf")).toBe("3,0 % der Züge in Köln Hbf hielten an einem anderen Gleis als geplant.");
    expect(gleisSatz({ gefunden: false })).toBe("");
  });
});
