import { describe, expect, it } from "vitest";
import { teilAdresse, vorschauAdresse } from "./teilbild.ts";

describe("Teilen", () => {
  it("zeigt das Vorschaubild, das auch der Server der Adresse gibt", () => {
    expect(vorschauAdresse({ seite: "ueberblick", frage: {} })).toBe("/vorschau.png");
    expect(vorschauAdresse({ seite: "ueberblick", frage: { tag: "2026-12-16" } })).toBe("/vorschau.png?tag=2026-12-16");
    expect(vorschauAdresse({ seite: "ort", teile: ["Köln Hbf"], frage: { tag: "2026-12-16", stunde: "8" } })).toBe("/vorschau/ort/K%C3%B6ln%20Hbf.png?tag=2026-12-16");
    expect(vorschauAdresse({ seite: "zahlen", frage: { tag: "2026-12-16" } })).toBe("/vorschau.png");
  });

  it("nimmt den eigenen Text in Bild und Adresse mit, ohne Leerraum am Rand", () => {
    expect(vorschauAdresse({ seite: "ort", teile: ["Kassel"], frage: {} }, " Schon wieder! ")).toBe("/vorschau/ort/Kassel.png?text=Schon+wieder%21");
    expect(teilAdresse({ seite: "ort", teile: ["Kassel"], frage: { tag: "2026-12-16" } }, "Schon wieder!", "https://oepnv.net"))
      .toBe("https://oepnv.net/ort/Kassel?tag=2026-12-16&text=Schon+wieder%21");
    expect(teilAdresse({ seite: "zahlen", frage: { text: "alt" } }, "")).toBe("/zahlen");
  });
});
