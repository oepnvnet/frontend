import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/svelte";
import Wetter from "./Wetter.svelte";
import { wetter } from "./wetter.js";
import { ZUSAMMENHANG } from "./beispiel.js";
import { geh, starte, weg } from "../../lib/weg.svelte.js";

beforeEach(() => vi.stubGlobal("scrollTo", () => {}));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("führt von jeder Stufe der Wetterwarnung nach Erkunden mit genau dieser Stufe", () => {
  const w = wetter(ZUSAMMENHANG);
  render(Wetter, { props: { reihen: w.reihen, basis: w.basis, von: "2026-10-19", bis: "2026-12-16" } });
  const markant = screen.getByRole("link", { name: /^markante Warnung/ });
  expect(markant.getAttribute("href")).toBe("/erkunden?von=2026-10-19&bis=2026-12-16&wetter=markante+Wetterwarnung");
});

it("bleibt bei einem Klick auf einen Verweis in einer Grafik in der Anwendung", async () => {
  starte();
  geh("/zahlen");
  const w = wetter(ZUSAMMENHANG);
  render(Wetter, { props: { reihen: w.reihen, basis: w.basis, von: "2026-10-19", bis: "2026-12-16" } });
  const ereignis = new MouseEvent("click", { bubbles: true, cancelable: true, button: 0 });
  screen.getByRole("link", { name: /^Unwetterwarnung/ }).querySelector("text").dispatchEvent(ereignis);
  expect(ereignis.defaultPrevented).toBe(true);
  expect(weg.seite).toBe("erkunden");
  expect(weg.frage.wetter).toBe("Unwetterwarnung");
});

it("führt jedes Verkehrsmittel nach Erkunden mit seinen Gattungen am Tag", async () => {
  const { default: Verkehrsmittel } = await import("./Verkehrsmittel.svelte");
  const liste = [{ name: "Intercity und Eurocity", gattungen: ["IC", "EC"], fahrten: 900, anteil: 70 }, { name: "Bus", gattungen: ["Bus"], fahrten: 90000, anteil: 92 }];
  render(Verkehrsmittel, { props: { liste, tag: "2026-12-16" } });
  expect(screen.getByRole("link", { name: /^Intercity und Eurocity/ }).getAttribute("href")).toBe("/erkunden?von=2026-12-16&bis=2026-12-16&gattung=IC&gattung=EC");
});

it("führt jede Linie der Stunden nach Erkunden mit ihren Wochentagen", async () => {
  const { linienZiel } = await import("./stunden.js");
  expect(linienZiel("Wochenende", "2026-11-19", "2026-12-16")).toBe("/erkunden?von=2026-11-19&bis=2026-12-16&wochentag=Samstag&wochentag=Sonntag");
  expect(linienZiel("unbekannt", "a", "b")).toBe("");
});
