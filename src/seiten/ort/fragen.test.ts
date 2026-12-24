import { describe, expect, it } from "vitest";
import { holeOrt } from "./fragen.ts";
import { teilweise } from "../../lib/testhilfe.ts";

const VOLL = {
  kacheln: [{ kennzahl: "puenktlichkeit", wert: 80 }], halte: 900, mit_echtzeit: 880,
  listen: [{ dimension: "gattung", eintraege: [{ wert: "RE", halte: 400 }] }, { dimension: "bahnhof", eintraege: [{ wert: "Bebra", halte: 300 }] }],
};
const LEER = { kacheln: [{ kennzahl: "puenktlichkeit", wert: null }], halte: 0, mit_echtzeit: 0, listen: [] };

// Ein Server, der eine Stadt namens „Bebra“ und einen Bahnhof „Kassel Hbf“ kennt
interface Frage { dimension?: string; suche?: string; filter: { dimension: string; werte: string[] }[] }
function server(gefragt: [adresse: string, frage: Frage][]) {
  return async (adresse: string, frage: Frage) => {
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
    const gefragt: Parameters<typeof server>[0] = [];
    const o = await holeOrt(teilweise(server(gefragt)), "Bebra", "2026-12-16");
    expect(o.stadt).toBe(true);
    expect(o.bahnhoefe).toEqual(["Bebra"]);
    expect(gefragt).toHaveLength(1);
    expect(gefragt[0][1].filter[0].dimension).toBe("gemeinde");
  });

  it("nimmt einen Namen aus der Suche als Bahnhof, wenn es keine Stadt dieses Namens gibt", async () => {
    const o = await holeOrt(teilweise(server([])), "Kassel Hbf", "2026-12-16");
    expect(o.stadt).toBe(false);
    expect(o.k.leer).toBe(false);
    expect(o.bahnhoefe).toEqual(["Kassel Hbf"]);
  });

  it("kennt eine Stadt auch an einem Tag ohne Halte", async () => {
    const o = await holeOrt(teilweise(server([])), "Bebra", "2026-10-01");
    expect(o.k.leer).toBe(false); // der Server oben antwortet an jedem Tag
    const leer = await holeOrt(teilweise(async (a: string, f: Frage) => (a === "/editor/werte" ? { werte: f.dimension === "gemeinde" ? [{ wert: "Bebra" }] : [] } : LEER)), "Bebra", "2026-10-01");
    expect(leer).toMatchObject({ bekannt: true, stadt: true });
    const fremd = await holeOrt(teilweise(async (a: string) => (a === "/editor/werte" ? { werte: [] } : LEER)), "Nirgendwo", "2026-10-01");
    expect(fremd.bekannt).toBe(false);
  });

  it("schlägt Orte vor, die fast so heißen, auch ohne Umlaute und mit Zusatz", async () => {
    const kennt = ["Titisee-Neustadt", "Köln", "Mühldorf a.Inn"];
    const suche = (ort: string) => holeOrt(teilweise(async (a: string, f: Frage) => (a !== "/editor/werte" ? LEER
      : { werte: f.dimension === "gemeinde" ? kennt.filter((k) => k.startsWith(f.suche!)).map((wert) => ({ wert })) : [] })), ort, "2026-12-16");
    expect((await suche("Titisee")).aehnlich).toEqual(["Titisee-Neustadt"]);
    expect((await suche("Koeln")).aehnlich).toEqual(["Köln"]);
    expect((await suche("Mühldorf (Oberbay)")).aehnlich).toEqual(["Mühldorf a.Inn"]);
    expect((await suche("Xyz")).aehnlich).toEqual([]);
  });

  it("nimmt die Vorschläge des Servers, wenn er welche kennt", async () => {
    const o = await holeOrt(teilweise(async (a: string) => (a === "/orte/aehnlich?name=M%C3%BCnhcen" ? { orte: [{ name: "München", art: "gemeinde", land: "Bayern", halte: 9 }] } : a === "/editor/werte" ? { werte: [] } : LEER)), "Münhcen", "2026-12-16");
    expect(o.aehnlich).toEqual(["München"]);
  });
});
