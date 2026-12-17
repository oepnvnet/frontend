import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/svelte";
import Zahlen from "./Zahlen.svelte";
import { vergiss } from "../lib/daten.js";
import { geh } from "../lib/weg.svelte.js";
import { STAND, STRECKE, ZAHLEN } from "./zahlen/beispiel.js";

// Der Server mit Strecke (0.10.0) oder ohne (davor)
let mitStrecke = true;
beforeEach(() => {
  vergiss();
  vi.stubGlobal("scrollTo", () => {});
  vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  vi.stubGlobal("fetch", async (adresse) => {
    const a = String(adresse);
    const d = a.startsWith("/start/zahlen") ? STAND
      : a.startsWith("/muster/zahlen") ? (mitStrecke ? { ...ZAHLEN, ...STRECKE } : ZAHLEN)
      : {};
    return { ok: true, status: 200, text: async () => JSON.stringify(d) };
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("stellt die Pünktlichkeit gegen die gewählte Strecke und fragt, ob lange Fahrten später sind", async () => {
  mitStrecke = true;
  geh("/zahlen?tag=2026-12-16&gegen=strecke");
  render(Zahlen);
  expect(await screen.findByRole("heading", { name: "Je weiter die Fahrt, desto öfter zu spät" })).toBeTruthy();
  const wahl = within(screen.getByRole("radiogroup", { name: "Pünktlichkeit nach" }));
  expect(wahl.getByRole("radio", { name: "Strecke je Fahrt" }).getAttribute("aria-checked")).toBe("true");
  expect(wahl.getAllByRole("radio").map((r) => r.textContent)).toEqual(["Fahrten", "Strecke je Fahrt", "Abstand der Halte", "Tempo"]);
  expect(screen.getByRole("link", { name: /^ICE: 541 km je Fahrt, 67,8.%.pünktlich/ })).toBeTruthy();
  expect(await screen.findByRole("heading", { name: "Je länger die Fahrt, desto später?" })).toBeTruthy();
  expect(screen.getByText("ab 150 km")).toBeTruthy();
});

it("zeigt ohne Strecke vom Server nur die Fahrten, ohne Wahl und ohne Längen", async () => {
  mitStrecke = false;
  geh("/zahlen?tag=2026-12-16&gegen=strecke");
  render(Zahlen);
  expect(await screen.findByRole("heading", { name: "Wer oft fährt, fährt pünktlicher" })).toBeTruthy();
  expect(screen.queryByRole("radiogroup", { name: "Pünktlichkeit nach" })).toBeNull();
  expect(screen.queryByText("Je länger die Fahrt, desto später?")).toBeNull();
});
