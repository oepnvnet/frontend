import { describe, expect, it } from "vitest";
import { datum, fuerTag, mittel, paar, zeitraum, tageMitZeiten } from "./text.ts";

const jetzt = new Date("2026-12-17T10:00:00Z");

describe("text", () => {
  it("schreibt Tage und Zeiträume, das Jahr nur, wenn es nicht das laufende ist", () => {
    expect(datum("2026-10-06", jetzt)).toBe("6. Oktober");
    expect(datum("2025-10-06", jetzt)).toBe("6. Oktober 2025");
    expect(zeitraum("2026-10-18", "2026-12-16", jetzt)).toBe("Vom 18. Oktober bis 16. Dezember");
  });

  it("nennt den Tag nach „für“", () => {
    expect(fuerTag("2026-12-17", jetzt)).toBe("heute");
    expect(fuerTag("2026-12-16", jetzt)).toBe("gestern");
    expect(fuerTag("2026-12-03", jetzt)).toBe("den 3. Dezember");
  });

  it("zeigt eine Nachkommastelle nur, wenn zwei Werte sonst gleich aussähen", () => {
    expect(paar(95.4, 89.2)).toEqual(["95", "89"]);
    expect(paar(91.52, 91.2)).toEqual(["92", "91"]);
    expect(paar(91.52, 91.55)).toEqual(["91,5", "91,6"]);
  });

  it("wiegt das Mittel", () => {
    expect(mittel([{ a: 90, n: 3 }, { a: 80, n: 1 }], "a", "n")).toBe(87.5);
    expect(mittel([], "a", "n")).toBe(null);
  });
});

it("zählt nur Tage mit gemeldeten Zeiten, nicht Tage mit Fahrplan oder ein paar Meldungen", () => {
  const tag = (t: string, mit_echtzeit: number) => ({ tag: t, fahrten: 1, halte: 1, mit_echtzeit, puenktlichkeit: mit_echtzeit ? 90 : null, mittel: 1, ausgefallen: 0 });
  const tage = [tag("2026-12-18", 14e6), tag("2026-12-05", 0), tag("2026-12-15", 1474), tag("2026-12-16", 187856), tag("2026-12-17", 15e6), tag("2026-12-20", 7e6)];
  expect(tageMitZeiten(tage).map((t) => t.tag)).toEqual(["2026-12-17", "2026-12-18", "2026-12-20"]);
});
