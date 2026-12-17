import { describe, expect, it } from "vitest";
import { adresse, fenster, gestellt, leseFrage, pruefe, serverFrage } from "./frage.js";

describe("frage", () => {
  it("liest die Frage aus der Adresse", () => {
    const f = leseFrage({ von: " Köln Hbf ", nach: "Koblenz Hbf", tage: "samstag", ab: "17", bis: "20" });
    expect(f).toEqual({ von: "Köln Hbf", nach: "Koblenz Hbf", tage: "samstag", vonH: 17, bisH: 20 });
    expect(gestellt(f)).toBe(true);
    expect(adresse(f)).toEqual({ von: "Köln Hbf", nach: "Koblenz Hbf", tage: "samstag", ab: "17", bis: "20" });
    expect(serverFrage(f)).toEqual({ von: "Köln Hbf", nach: "Koblenz Hbf", tage: "samstag", von_h: "17", bis_h: "20" });
  });

  it("nimmt für Fehlendes und Unsinn werktags 6 bis 9 Uhr", () => {
    expect(leseFrage({})).toEqual({ von: "", nach: "", tage: "werktag", vonH: 6, bisH: 9 });
    expect(gestellt(leseFrage({ von: "Köln Hbf" }))).toBe(false);
    for (const q of [{ tage: "feiertag" }, { ab: "9", bis: "6" }, { ab: "x", bis: "9" }, { ab: "6", bis: "25" }]) {
      expect(leseFrage(q)).toMatchObject({ tage: "werktag", vonH: 6, bisH: 9 });
    }
  });

  it("bietet Fenster über drei Stunden und eines aus der Adresse", () => {
    const f = fenster(6, 9);
    expect(f).toHaveLength(22);
    expect(f[6]).toEqual({ wert: "6-9", name: "6 bis 9 Uhr" });
    expect(f.at(-1)).toEqual({ wert: "21-24", name: "21 bis 24 Uhr" });
    const breit = fenster(5, 22);
    expect(breit).toHaveLength(23);
    expect(breit.map((o) => o.wert).slice(5, 7)).toEqual(["5-8", "5-22"]);
  });

  it("verlangt Start und Ziel, verschieden", () => {
    expect(pruefe("", " ")).toBe("Start und Ziel eintragen, etwa Köln Hbf und Koblenz Hbf.");
    expect(pruefe("Köln Hbf", "")).toBe("Das Ziel eintragen, etwa Koblenz Hbf.");
    expect(pruefe("", "Bonn")).toBe("Den Start eintragen, etwa Köln Hbf.");
    expect(pruefe("Bonn Hbf", "bonn hbf")).toBe("Start und Ziel sind gleich. Ein anderes Ziel wählen.");
    expect(pruefe("Köln Hbf", "Bonn Hbf")).toBe("");
  });
});
