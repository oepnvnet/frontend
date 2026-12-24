import { describe, expect, it } from "vitest";
import { PROGNOSEN } from "./beispiel.ts";
import { reihen, satzPrognosen, vorlauf } from "./prognosen.ts";
import { teilweise } from "../../lib/testhilfe.ts";

describe("reihen", () => {
  it("teilt jeden Vorlauf in genau, knapp daneben und mehr, der längste zuerst", () => {
    const r = reihen(PROGNOSEN);
    expect(r!.map((x) => x.vor)).toEqual([30, 15, 5]);
    expect(r![0].genau1).toBe(53.2);
    expect(r![0].bis3).toBeCloseTo(26.7, 6);
    expect(r![2].mehr).toBeCloseTo(11.7, 6);
    for (const x of r!) expect(x.genau1 + x.bis3 + x.mehr).toBeCloseTo(100, 6);
  });

  it("schweigt ohne geprüfte Halte", () => {
    expect(reihen({ gesamt: [teilweise({ vor_min: 5, halte: 0 })] })).toBe(null);
    expect(reihen(null)).toBe(null);
  });
});

describe("satzPrognosen", () => {
  it("nennt den kurzen und den langen Vorlauf und die Richtung der Abweichung", () => {
    expect(satzPrognosen(PROGNOSEN, "Gestern")).toEqual({
      titel: "Fünf Minuten vorher stimmte die Anzeige bei 9 von 10 Halten auf 3 Minuten genau",
      satz: "Gestern, eine halbe Stunde vor der Ankunft, waren es 8 von 10. Im Schnitt kamen Bus und Bahn 1 bis 2 Minuten später als angezeigt.",
    });
  });

  it("sagt „früher“, wenn die Anzeige zu vorsichtig war, und nichts, wenn sie mal so, mal so lag", () => {
    const vorsichtig = { gesamt: PROGNOSEN.gesamt.map((s) => ({ ...s, neigung: 1.2 })) };
    expect(satzPrognosen(vorsichtig, "Gestern")!.satz).toMatch(/Im Schnitt kamen Bus und Bahn früher als angezeigt\.$/);
    const gemischt = { gesamt: PROGNOSEN.gesamt.map((s, i) => ({ ...s, neigung: [-1, 0.2, -0.8][i] })) };
    expect(satzPrognosen(gemischt, "Gestern")!.satz).toBe("Gestern, eine halbe Stunde vor der Ankunft, waren es 8 von 10.");
  });

  it("kommt mit einem einzigen Vorlauf aus", () => {
    const eins = { gesamt: [{ ...PROGNOSEN.gesamt[2], neigung: -1 }] };
    expect(satzPrognosen(eins, "Gestern")!.satz).toBe("Im Schnitt kamen Bus und Bahn 1 Minute später als angezeigt.");
  });

  it("schreibt den Vorlauf in Worten", () => {
    expect(vorlauf(15)).toBe("Eine Viertelstunde");
    expect(vorlauf(30, false)).toBe("eine halbe Stunde");
    expect(vorlauf(45)).toBe("45 Minuten");
  });
});
