// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/svelte";
import Inhalt from "./erkunden/Inhalt.svelte";
import { vergiss } from "../lib/daten.ts";
import { teilweise } from "../lib/testhilfe.ts";
import { geh } from "../lib/weg.svelte.ts";
import type { Verzeichnis } from "../lib/antworten.ts";

afterEach(() => { cleanup(); vi.unstubAllGlobals(); vergiss(); });

const VZ = { kennzahlen: [{ schluessel: "puenktlichkeit", name: "Pünktlichkeit", einheit: "%" }], dimensionen: [{ schluessel: "gattung", name: "Gattung", werte: "stufen", stufen: [] }], listen: ["gattung"], mindestfahrten: 200 };
const ANTWORT = { kacheln: [{ kennzahl: "puenktlichkeit", wert: 88 }], halte: 1000, mit_echtzeit: 900, listen: [] };

it("zeigt die Antwort, bevor die Gleiswechsel da sind, und sagt es, wenn sie nicht laden", async () => {
  vi.stubGlobal("scrollTo", () => {});
  let gleise: (r: Response) => void = () => {};
  vi.stubGlobal("fetch", (adresse: string) => adresse === "/muster/gleiswechsel" ? new Promise((r) => (gleise = r))
    : Promise.resolve(new Response(JSON.stringify(adresse === "/erkunden/karte" ? { bahnhoefe: [] } : ANTWORT))));
  geh("/erkunden?von=2026-12-01&bis=2026-12-20");
  render(Inhalt, { vz: teilweise<Verzeichnis>(VZ) });
  expect((await screen.findByRole("heading", { level: 1 })).textContent).toContain("88 von 100 Halten");
  expect(await screen.findByRole("heading", { name: "Gleiswechsel" })).toBeTruthy();
  gleise(new Response(JSON.stringify({ fehler: "Der Zeitraum ist zu lang. Wähl höchstens sieben Tage." }), { status: 422 }));
  expect(await screen.findByText("Der Zeitraum ist zu lang. Wähl höchstens sieben Tage.")).toBeTruthy();
});
