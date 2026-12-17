import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/svelte";
import Teilen from "./Teilen.svelte";
import { geh } from "./weg.svelte.js";

beforeEach(() => {
  vi.stubGlobal("scrollTo", () => {});
  // jsdom kennt die Fenster von <dialog> nicht
  HTMLDialogElement.prototype.showModal ??= function () { this.open = true; };
  HTMLDialogElement.prototype.close ??= function () { this.open = false; };
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("kopiert die saubere Adresse der Ansicht", async () => {
  const schreibe = vi.fn(async () => {});
  vi.stubGlobal("navigator", { clipboard: { writeText: schreibe } });
  geh("/erkunden?toleranz=5&gattung=ICE&von=2026-12-01&kennzahl=puenktlichkeit");
  render(Teilen);
  await fireEvent.click(screen.getByRole("button", { name: "Ansicht teilen" }));
  expect(schreibe).toHaveBeenCalledWith(location.origin + "/erkunden?von=2026-12-01&gattung=ICE");
  expect(await screen.findByText("Link kopiert")).toBeTruthy();
});

it("zeigt die Adresse zum Kopieren, wenn der Browser die Zwischenablage sperrt", async () => {
  vi.stubGlobal("navigator", { clipboard: { writeText: async () => { throw new Error("verboten"); } } });
  geh("/zahlen?tag=2026-12-01");
  render(Teilen);
  await fireEvent.click(screen.getByRole("button", { name: "Ansicht teilen" }));
  expect(screen.getByLabelText("Adresse").value).toBe(location.origin + "/zahlen?tag=2026-12-01");
});
