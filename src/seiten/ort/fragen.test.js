import { describe, expect, it } from "vitest";
import { holeOrt } from "./fragen.js";

const VOLL = {
  kacheln: [{ kennzahl: "puenktlichkeit", wert: 80 }], halte: 900, mit_echtzeit: 880,
  listen: [{ dimension: "gattung", eintraege: [{ wert: "RE", halte: 400 }] }, { dimension: "bahnhof", eintraege: [{ wert: "Bebra", halte: 300 }] }],
};
const LEER = { kacheln: [{ kennzahl: "puenktlichkeit", wert: null }], halte: 0, mit_echtzeit: 0, listen: [] };

// Ein Server, der eine Stadt namens „Bebra“ und einen Bahnhof „Kassel Hbf“ kennt
function server(gefragt) {
  return async (adresse, frage) => {
    gefragt.push([adresse, frage]);
    if (adresse === "/editor/werte") return { werte: frage.dimension === "gemeinde" && frage.suche === "Bebra" ? [{ wert: "Bebra" }] : [] };
    const f = frage.filter[0];
    if (f.dimension === "gemeinde" && f.werte[0] === "Bebra") return VOLL;
    if (f.dimension === "bahnhof" && f.werte[0] === "Kassel Hbf") return VOLL;
    return LEER;
  };
}

describe("holeOrt", () => {
  it("öffnet einen Namen von der Karte als Stadt", async () => {
    const gefragt = [];
    const o = await holeOrt(server(gefragt), "Bebra", "2026-12-16");
    expect(o.stadt).toBe(true);
    expect(o.bahnhoefe).toEqual(["Bebra"]);
    expect(gefragt).toHaveLength(1);
    expect(gefragt[0][1].filter[0].dimension).toBe("gemeinde");
  });

  it("nimmt einen Namen aus der Suche als Bahnhof, wenn es keine Stadt dieses Namens gibt", async () => {
    const o = await holeOrt(server([]), "Kassel Hbf", "2026-12-16");
    expect(o.stadt).toBe(false);
    expect(o.k.leer).toBe(false);
    expect(o.bahnhoefe).toEqual(["Kassel Hbf"]);
  });

  it("kennt eine Stadt auch an einem Tag ohne Halte", async () => {
    const o = await holeOrt(server([]), "Bebra", "2026-10-01");
    expect(o.k.leer).toBe(false); // der Server oben antwortet an jedem Tag
    const leer = await holeOrt(async (a, f) => (a === "/editor/werte" ? { werte: f.dimension === "gemeinde" ? [{ wert: "Bebra" }] : [] } : LEER), "Bebra", "2026-10-01");
    expect(leer).toMatchObject({ bekannt: true, stadt: true });
    const fremd = await holeOrt(async (a) => (a === "/editor/werte" ? { werte: [] } : LEER), "Nirgendwo", "2026-10-01");
    expect(fremd.bekannt).toBe(false);
  });
});
