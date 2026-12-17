import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/svelte";
import Verbindung from "./Verbindung.svelte";
import { vergiss } from "../lib/daten.js";
import { geh } from "../lib/weg.svelte.js";

beforeEach(() => {
  vi.stubGlobal("scrollTo", () => {});
  vergiss();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("rechnet ohne eigene Frage das Beispiel und sagt, dass es eins ist", async () => {
  const gefragt = [];
  vi.stubGlobal("fetch", async (adresse) => {
    gefragt.push(String(adresse));
    return new Response(JSON.stringify({ fertig: true, abfahrten: [], tage: [], tagesart: "werktag", hinweise: [] }));
  });
  geh("/verbindung");
  render(Verbindung);
  expect(await screen.findByText(/Oben eine eigene Strecke eintragen/)).toBeTruthy();
  await vi.waitFor(() => expect(gefragt.some((a) => a.startsWith("/reise/zeiten?") && a.includes("von=K%C3%B6ln+Hbf") && a.includes("nach=Koblenz+Hbf"))).toBe(true));
});
