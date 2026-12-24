// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, onTestFinished, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/svelte";
import Zahlen from "./Zahlen.svelte";
import { geh } from "../lib/weg.svelte.ts";
import { tag } from "../lib/zeit.ts";
import { PROGNOSEN, STAND, ZAHLEN, ZUSAMMENHANG } from "./zahlen/beispiel.ts";

// Heute gibt es noch keine Gattungen und keine Prognosen, gestern schon
beforeEach(() => {
  vi.stubGlobal("scrollTo", () => {});
  vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  vi.stubGlobal("fetch", async (adresse: string) => {
    const a = String(adresse);
    const heute = a.includes("tag=" + tag(0));
    const d = a.startsWith("/start/zahlen") ? STAND
      : a.startsWith("/muster/zahlen") ? (heute ? { ...ZAHLEN, gattungen: [] } : ZAHLEN)
      : a.startsWith("/muster/zusammenhang") ? ZUSAMMENHANG
      : a.startsWith("/karte/prognosen") ? (heute ? { ...PROGNOSEN, gesamt: [] } : PROGNOSEN)
      : {};
    return { ok: true, status: 200, text: async () => JSON.stringify(d) };
  });
  geh("/zahlen");
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("zeigt früh am Morgen den letzten vollen Tag statt eines leeren Befunds", async () => {
  render(Zahlen);
  // Verkehrsmittel und Prognosen; die beiden kommen nicht im selben Takt an
  await waitFor(() => expect(screen.getAllByText(/^Gestern/, { selector: ".satz" })).toHaveLength(2));
  expect(screen.queryByText(/zu wenige Fahrten/)).toBeNull();
});

it("lässt einen Befund ohne Daten ganz weg, statt seinen Platz frei zu halten", async () => {
  // Ohne Tage gibt es keine Wochentage: der Befund meldet sich als leer, das Raster schließt die Lücke
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-17T12:00:00+01:00")); // der 16.12. ist "gestern"
  onTestFinished(() => { vi.useRealTimers(); });
  vi.stubGlobal("fetch", async (adresse: string) => {
    const a = String(adresse);
    const d = a.startsWith("/start/zahlen") ? STAND : a.startsWith("/muster/zahlen") ? { ...ZAHLEN, tage: [] } : a.startsWith("/muster/zusammenhang") ? ZUSAMMENHANG : {};
    return { ok: true, status: 200, text: async () => JSON.stringify(d) };
  });
  geh("/zahlen?tag=2026-12-16");
  render(Zahlen);
  await screen.findByText(/^Gestern/, { selector: ".satz" });
  await waitFor(() => expect(document.querySelectorAll<HTMLElement>("section.befund > .ohne").length).toBeGreaterThan(0));
});
