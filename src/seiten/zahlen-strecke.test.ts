// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/svelte";
import Zahlen from "./Zahlen.svelte";
import { vergiss } from "../lib/daten.ts";
import { geh } from "../lib/weg.svelte.ts";
import { STAND, STRECKE, ZAHLEN } from "./zahlen/beispiel.ts";

// Der Server mit Strecke (0.10.0) oder ohne (davor)
let mitStrecke = true;
beforeEach(() => {
  vergiss();
  vi.stubGlobal("scrollTo", () => {});
  vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  vi.stubGlobal("fetch", async (adresse: string) => {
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

it("zeigt den Anfang, die Mitte und das Ende der Fahrt als eigenes Bild", async () => {
  mitStrecke = true;
  geh("/zahlen?tag=2026-12-16");
  render(Zahlen);
  expect(await screen.findByRole("heading", { name: "Am Ende der Fahrt ist die Verspätung am größten" })).toBeTruthy();
  expect(screen.getByText("Ende")).toBeTruthy();
});

it("fragt nach ein paar Sekunden erneut, solange die Auskunft die Längen noch rechnet", async () => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"], shouldAdvanceTime: true });
  let antworten = 0;
  const rechnet = { ...ZAHLEN, ...STRECKE, laengen_stufen: [], gattungen: STRECKE.gattungen.map((g) => ({ ...g, km_geplant: null, fahrt_km_mittel: null, halt_abstand_km: null, tempo_kmh: null })) };
  vi.stubGlobal("fetch", async (adresse: string) => {
    const a = String(adresse);
    const d = a.startsWith("/start/zahlen") ? STAND : a.startsWith("/muster/zahlen") ? (++antworten === 1 ? rechnet : { ...ZAHLEN, ...STRECKE }) : {};
    return { ok: true, status: 200, text: async () => JSON.stringify(d) };
  });
  try {
    geh("/zahlen?tag=2026-12-16");
    render(Zahlen);
    expect(await screen.findByRole("heading", { name: "Wer oft fährt, fährt pünktlicher" })).toBeTruthy();
    expect(screen.queryByText("Je länger die Fahrt, desto später?")).toBeNull();
    await vi.advanceTimersByTimeAsync(4500);
    expect(await screen.findByRole("heading", { name: "Je länger die Fahrt, desto später?" })).toBeTruthy();
    expect(screen.getByRole("radiogroup", { name: "Pünktlichkeit nach" })).toBeTruthy();
  } finally {
    vi.useRealTimers();
  }
});

it("zeigt ohne Strecke vom Server nur die Fahrten, ohne Wahl und ohne Längen", async () => {
  mitStrecke = false;
  geh("/zahlen?tag=2026-12-16&gegen=strecke");
  render(Zahlen);
  expect(await screen.findByRole("heading", { name: "Wer oft fährt, fährt pünktlicher" })).toBeTruthy();
  expect(screen.queryByRole("radiogroup", { name: "Pünktlichkeit nach" })).toBeNull();
  expect(screen.queryByText("Je länger die Fahrt, desto später?")).toBeNull();
});
