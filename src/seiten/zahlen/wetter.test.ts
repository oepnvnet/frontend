import { describe, expect, it } from "vitest";
import { ZUSAMMENHANG } from "./beispiel.ts";
import { ereignisName, satzWetter, wetter } from "./wetter.ts";
import { teilweise } from "../../lib/testhilfe.ts";

const jetzt = new Date("2026-12-17T10:00:00Z");
const mitSchwere = (anteile: number[]) => ({ ...ZUSAMMENHANG, schwere: ZUSAMMENHANG.schwere.map((s, i) => ({ ...s, puenktlich: anteile[i] })) });

describe("wetter", () => {
  it("schreibt die Warnungen des Wetterdienstes lesbar", () => {
    expect(ereignisName("ERGIEBIGER DAUERREGEN")).toBe("Ergiebiger Dauerregen");
    expect(ereignisName("ORKANARTIGE BÖEN")).toBe("Orkanartige Böen");
    expect(ereignisName("FROST")).toBe("Frost");
  });

  it("reiht die Stufen der Warnung und findet die Warnung mit dem tiefsten Anteil", () => {
    const w = wetter(ZUSAMMENHANG);
    expect(w!.reihen.map((r) => [r.name, r.anteil])).toEqual([["ohne Warnung", 91.52], ["Wetterwarnung", 91.55], ["markante Warnung", 90.08], ["Unwetterwarnung", 86.96]]);
    expect(w!.basis).toBe(91.52);
    // Schneefall lag mit 82,86 noch tiefer, aber nur an 353.000 Halten
    expect(w!.schlimmstes).toEqual({ name: "Ergiebiger Dauerregen", anteil: 86.41 });
  });

  it("schweigt ohne Wert ohne Warnung", () => {
    expect(wetter({ ...ZUSAMMENHANG, schwere: ZUSAMMENHANG.schwere.slice(1) })).toBe(null);
    expect(wetter(teilweise({}))).toBe(null);
  });
});

describe("satzWetter", () => {
  it("sagt, ab welcher Stufe es deutlich unpünktlicher wurde", () => {
    expect(satzWetter(wetter(ZUSAMMENHANG)!, jetzt)).toEqual({
      titel: "Erst bei Unwetterwarnungen kamen Bus und Bahn deutlich öfter zu spät",
      satz: "Vom 18. Oktober bis 16. Dezember waren ohne Warnung des Wetterdienstes 92 Prozent der Halte pünktlich, bei Unwetterwarnungen 87. Am unpünktlichsten war es bei der Warnung „Ergiebiger Dauerregen“: 86,4 Prozent.",
    });
  });

  it("sagt „schon“, wenn es bei der ersten Stufe kippt, und „wenig“, wenn nie", () => {
    expect(satzWetter(wetter(mitSchwere([91.5, 89, 88, 85]))!, jetzt).titel).toBe("Schon bei einfachen Warnungen kamen Bus und Bahn öfter zu spät");
    const wenig = satzWetter(wetter(mitSchwere([91.5, 91.2, 90.8, 90.1]))!, jetzt);
    expect(wenig.titel).toBe("Wetterwarnungen änderten an der Pünktlichkeit wenig");
    expect(wenig.satz).toMatch(/ohne Warnung des Wetterdienstes 92 Prozent der Halte pünktlich, bei Unwetterwarnungen 90\./);
  });
});
