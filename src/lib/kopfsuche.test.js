import { expect, it } from "vitest";
import { gruppenAus, ziel } from "./kopfsuche.js";

it("ordnet Treffer nach Halt, Ort, Linie und Zug und führt jeden an seinen Ort", () => {
  const g = gruppenAus([{ werte: [{ wert: "Kassel Hbf" }] }, null, { werte: [{ wert: "RE4 · National Express" }] }, { werte: [] }]);
  expect(g.map((x) => x.name)).toEqual(["Halte", "Linien"]);
  expect(ziel(g[0].eintraege[0])).toBe("/ort/Kassel%20Hbf");
  expect(ziel({ wert: "gemeinde\nKassel" }, { tag: "2026-12-16" })).toBe("/ort/Kassel?tag=2026-12-16");
  expect(ziel(g[1].eintraege[0])).toBe("/erkunden?linie=RE4+%C2%B7+National+Express");
  expect(ziel({ wert: "zugnummer\nICE 578" }, { tag: "2026-12-16" })).toBe("/erkunden?von=2026-12-16&bis=2026-12-16&zugnummer=ICE+578");
});
