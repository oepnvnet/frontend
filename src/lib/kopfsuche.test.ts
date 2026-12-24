import { expect, it } from "vitest";
import { gruppenAus, ziel } from "./kopfsuche.ts";
import { lies } from "./weg.svelte.ts";
import { teilweise } from "./testhilfe.ts";

it("ordnet Treffer nach Halt, Ort, Linie und Zug und führt jeden an seinen Ort", () => {
  const g = gruppenAus([{ werte: [teilweise({ wert: "Kassel Hbf" })] }, null, { werte: [teilweise({ wert: "RE4 · National Express" })] }, { werte: [] }]);
  expect(g.map((x) => x.name)).toEqual(["Halte", "Linien"]);
  expect(ziel(g[0].eintraege[0])).toBe("/ort/Kassel%20Hbf");
  expect(ziel({ wert: "gemeinde\nKassel" }, { tag: "2026-12-16" })).toBe("/ort/Kassel?tag=2026-12-16");
  expect(ziel(g[1].eintraege[0])).toBe("/linie/RE4%20%C2%B7%20National%20Express");
  expect(lies("/linie/RE4%20%C2%B7%20National%20Express")).toMatchObject({ seite: "linie", teile: ["RE4 · National Express"] });
  expect(ziel({ wert: "zugnummer\nICE 578" }, { tag: "2026-12-16" })).toBe("/zug/ICE%20578");
});
