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
