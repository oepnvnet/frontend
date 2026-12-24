// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/svelte";
import Teilen from "./Teilen.svelte";
import { vergiss } from "./daten.ts";
import { geh } from "./weg.svelte.ts";

beforeEach(() => {
  vi.stubGlobal("scrollTo", () => {});
  vergiss();
  // jsdom kennt die Fenster von <dialog> nicht
  HTMLDialogElement.prototype.showModal ??= function () { this.open = true; };
  HTMLDialogElement.prototype.close ??= function () { this.open = false; };
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const verzeichnis = (ansicht: object) => vi.stubGlobal("fetch", async () => new Response(JSON.stringify({ ansicht })));

it("zeigt das Vorschaubild der Ansicht und kopiert ihre saubere Adresse", async () => {
  const schreibe = vi.fn(async () => {});
  vi.stubGlobal("navigator", { clipboard: { writeText: schreibe } });
  verzeichnis({ teilen_text_max: 140 });
  geh("/ort/K%C3%B6ln?tag=2026-12-01&stunde=8");
  render(Teilen);
  await fireEvent.click(screen.getByRole("button", { name: "Seite teilen" }));
  expect(screen.getByRole("img").getAttribute("src")).toBe("/vorschau/ort/K%C3%B6ln.png?tag=2026-12-01");
  // Ohne vorschau_text vom Server gibt es kein Feld für eigenen Text
  expect(screen.queryByLabelText("Eigener Text im Bild")).toBeNull();
  await fireEvent.click(screen.getByRole("button", { name: "Link kopieren" }));
  expect(schreibe).toHaveBeenCalledWith(location.origin + "/ort/K%C3%B6ln?tag=2026-12-01&stunde=8");
  expect(await screen.findByText("Link kopiert")).toBeTruthy();
});

it("nimmt eigenen Text in Adresse und Bild, wenn der Server ihn kennt", async () => {
  vi.useFakeTimers();
  const schreibe = vi.fn(async () => {});
  vi.stubGlobal("navigator", { clipboard: { writeText: schreibe } });
  verzeichnis({ teilen_text_max: 140, vorschau_text: true });
  geh("/");
  render(Teilen);
  await fireEvent.click(screen.getByRole("button", { name: "Seite teilen" }));
  await vi.runAllTimersAsync();
  const feld = await screen.findByLabelText("Eigener Text im Bild");
  await fireEvent.input(feld, { target: { value: "Schon wieder" } });
  await vi.advanceTimersByTimeAsync(600);
  expect(screen.getByRole("img").getAttribute("src")).toBe("/vorschau.png?text=Schon+wieder");
  await fireEvent.click(screen.getByRole("button", { name: "Link kopieren" }));
  expect(schreibe).toHaveBeenCalledWith(location.origin + "/?text=Schon+wieder");
  vi.useRealTimers();
});

it("zeigt die Adresse zum Kopieren, wenn der Browser die Zwischenablage sperrt", async () => {
  vi.stubGlobal("navigator", { clipboard: { writeText: async () => { throw new Error("verboten"); } } });
  verzeichnis({});
  geh("/zahlen?tag=2026-12-01");
  render(Teilen);
  await fireEvent.click(screen.getByRole("button", { name: "Seite teilen" }));
  await fireEvent.click(screen.getByRole("button", { name: "Link kopieren" }));
  expect(screen.getByLabelText<HTMLInputElement>("Adresse").value).toBe(location.origin + "/zahlen?tag=2026-12-01");
});
