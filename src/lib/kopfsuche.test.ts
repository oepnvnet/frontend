import { expect, it } from "vitest";
import { ARTEN, ziel } from "./kopfsuche.ts";
import { lies } from "./weg.svelte.ts";
import { teilweise } from "./testhilfe.ts";

it("ordnet Treffer nach Halt, Ort, Linie und Zug und führt jeden an seinen Ort", () => {
  const treffer = (dimension: string, wert: string) => ARTEN.find((a) => a.dimension === dimension)!.eintrag(teilweise({ wert }), []);
  expect(ARTEN.map((a) => a.name)).toEqual(["Halte", "Orte", "Linien", "Züge"]);
  expect(ziel(treffer("bahnhof", "Kassel Hbf"))).toBe("/ort/Kassel%20Hbf");
  expect(ziel({ wert: "gemeinde\nKassel" }, { tag: "2026-12-16" })).toBe("/ort/Kassel?tag=2026-12-16");
  expect(ziel(treffer("linie", "RE4 · National Express"))).toBe("/linie/RE4%20%C2%B7%20National%20Express");
  expect(lies("/linie/RE4%20%C2%B7%20National%20Express")).toMatchObject({ seite: "linie", teile: ["RE4 · National Express"] });
  expect(ziel({ wert: "zugnummer\nICE 578" }, { tag: "2026-12-16" })).toBe("/zug/ICE%20578");
});
