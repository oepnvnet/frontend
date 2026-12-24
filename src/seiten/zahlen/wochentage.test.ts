import { describe, expect, it } from "vitest";
import { TAGE } from "./beispiel.ts";
import { satzWochentage, wochentag, wochentage } from "./wochentage.ts";

const jetzt = new Date("2026-12-17T10:00:00Z");

describe("wochentage", () => {
  it("kennt den Wochentag eines Datums", () => {
    expect(wochentag("2026-12-14")).toBe(0);
    expect(wochentag("2026-12-13")).toBe(6);
    expect(wochentag("2026-12-18")).toBe(4);
  });

  it("ordnet die 60 Tage bis zum 16. Dezember ihren Wochentagen zu", () => {
    const w = wochentage(TAGE, jetzt);
    expect(w!.spalten.map((s) => s.tage.length)).toEqual([9, 9, 9, 8, 8, 8, 9]);
    expect(w).toMatchObject({ von: "2026-10-18", bis: "2026-12-16" });
    expect(w!.spalten[6].tage[0]).toEqual({ tag: "2026-10-18", anteil: 95.4, mit: 1473979 });
    expect(w!.spalten[6].mittel).toBeCloseTo(95.35, 2);
    expect(w!.spalten[1].mittel).toBeCloseTo(89.74, 2);
  });

  it("lässt den laufenden Tag weg", () => {
    const w = wochentage(TAGE, new Date("2026-12-16T10:00:00Z"));
    expect(w!.bis).toBe("2026-12-15");
    expect(w!.spalten[2].tage.length).toBe(8);
  });

  it("schweigt, wenn ein Wochentag nur einmal vorkommt", () => {
    expect(wochentage(TAGE.slice(-10), jetzt)).toBe(null);
    expect(wochentage([], jetzt)).toBe(null);
  });
});

describe("satzWochentage", () => {
  it("nennt den besten und den schlechtesten Wochentag", () => {
    expect(satzWochentage(wochentage(TAGE, jetzt)!, jetzt)).toEqual({
      titel: "Sonntags waren Bus und Bahn am pünktlichsten",
      satz: "Vom 18. Oktober bis 16. Dezember waren sonntags im Schnitt 95 Prozent der Halte pünktlich, dienstags nur 90.",
      beste: 6,
      schlechteste: 1,
    });
  });

  it("sagt „ähnlich“, wenn die Wochentage nah beieinander liegen", () => {
    const gleich = TAGE.map((t, i) => ({ ...t, puenktlichkeit: 90 + (i % 7) * 0.1 }));
    const s = satzWochentage(wochentage(gleich, jetzt)!, jetzt);
    expect(s.titel).toBe("An allen Wochentagen waren Bus und Bahn ähnlich pünktlich");
    expect(s.satz).toBe("Vom 18. Oktober bis 16. Dezember waren an jedem Wochentag im Schnitt 90 bis 91 Prozent der Halte pünktlich.");
    const ganzGleich = TAGE.map((t, i) => ({ ...t, puenktlichkeit: 90 + (i % 7) * 0.05 }));
    expect(satzWochentage(wochentage(ganzGleich, jetzt)!, jetzt).satz).toMatch(/im Schnitt 90,0 bis 90,3 Prozent/);
  });
});
