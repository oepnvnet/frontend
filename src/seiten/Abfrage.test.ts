// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/svelte";
import Abfrage from "./Abfrage.svelte";
import { vergiss } from "../lib/daten.ts";
import { geh } from "../lib/weg.svelte.ts";

const VERZEICHNIS = { kennzahlen: [{ schluessel: "puenktlichkeit", name: "Pünktlichkeit", einheit: "%" }], dimensionen: [{ schluessel: "zugnummer", name: "Zug" }, { schluessel: "tag", name: "Tag" }], vorlagen: [], stunden_max: 48 };
const antwort = (wert: number) => ({ kennzahl: VERZEICHNIS.kennzahlen[0], dimensionen: [], zellen: [], gesamt: { wert, halte: 100, mit_echtzeit: 100 }, hinweise: null, toleranz_min: 5, sql: "" });
let gib: Record<string, (wert: number) => void>;

beforeEach(() => {
  vergiss();
  gib = {};
  vi.stubGlobal("scrollTo", () => {});
  vi.stubGlobal("fetch", async (adresse: string, init?: RequestInit) => {
    if (adresse === "/erkunden/verzeichnis") return new Response(JSON.stringify(VERZEICHNIS));
    if (adresse !== "/editor/abfrage") return new Response("{}");
    const zug = JSON.parse(String(init!.body)).filter[0].werte[0];
    return new Promise((ok) => (gib[zug] = (wert) => ok(new Response(JSON.stringify(antwort(wert))))));
  });
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

it("behält die alte Überschrift, solange die Zahlen der neuen Frage noch laden", async () => {
  geh("/abfrage?von=2026-12-16&bis=2026-12-16&zugnummer=S19+32005");
  render(Abfrage);
  await vi.waitFor(() => expect(gib["S19 32005"]).toBeTypeOf("function"));
  gib["S19 32005"](97);
  const kopf = await screen.findByRole("heading", { level: 1 });
  expect(kopf.textContent).toMatch(/^S19 32005: .*97 von 100 Halten/);
  geh("/abfrage?von=2026-12-16&bis=2026-12-16&zugnummer=ICE+91+229");
  await vi.waitFor(() => expect(gib["ICE 91 229"]).toBeTypeOf("function"));
  expect(screen.getByRole("heading", { level: 1 }).textContent).toMatch(/^S19 32005: .*97 von 100/);
  gib["ICE 91 229"](77);
  await vi.waitFor(() => expect(screen.getByRole("heading", { level: 1 }).textContent).toMatch(/^ICE 229: .*77 von 100/));
});
