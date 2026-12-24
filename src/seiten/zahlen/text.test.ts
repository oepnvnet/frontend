import { describe, expect, it } from "vitest";
import { datum, fuerTag, mittel, paar, zeitraum } from "./text.ts";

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
