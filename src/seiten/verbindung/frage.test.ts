import { describe, expect, it } from "vitest";
import { adresse, gestellt, leseFrage, pruefeFelder, serverFrage } from "./frage.ts";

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

  it("sagt am Feld, was fehlt, und nur dort", () => {
    expect(pruefeFelder("", " ")).toEqual({ von: "Trag ein, wo du losfährst, etwa Köln Hbf.", nach: "Trag dein Ziel ein, etwa Koblenz Hbf." });
    expect(pruefeFelder("Köln Hbf", "")).toEqual({ von: "", nach: "Trag dein Ziel ein, etwa Koblenz Hbf." });
    expect(pruefeFelder("Bonn Hbf", "bonn hbf")).toEqual({ von: "", nach: "Start und Ziel sind gleich. Wähl ein anderes Ziel." });
    expect(pruefeFelder("Köln Hbf", "Bonn Hbf")).toEqual({ von: "", nach: "" });
  });
});

it("nimmt den ersten Wert, wenn ein Parameter zweimal in der Adresse steht", () => {
  expect(leseFrage({ von: ["Köln Hbf", "Bonn Hbf"], nach: "Koblenz Hbf", tage: ["samstag", "alle"] })).toMatchObject({ von: "Köln Hbf", nach: "Koblenz Hbf", tage: "samstag" });
});

it("schickt den Namen eines Halts ohne Komma, eine Adresse mit Hausnummer unverändert", () => {
  const f = { von: "Düren, Bf", nach: "Hauptstr. 5, Köln", tage: "werktag" as const, vonH: 6, bisH: 9 };
  expect(serverFrage(f)).toMatchObject({ von: "Düren Bf", nach: "Hauptstr. 5, Köln" });
  expect(adresse(f).von).toBe("Düren, Bf");
});
