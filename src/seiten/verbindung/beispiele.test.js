import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/svelte";
import Beispiele from "./Beispiele.svelte";
import { vergiss } from "../../lib/daten.js";
import { KOELN } from "./beispiel.js";

beforeEach(() => {
  vergiss();
  // Der Server hat jede Strecke schon gerechnet: die erste Antwort trägt das Ergebnis
  vi.stubGlobal("fetch", async () => ({ ok: true, status: 200, text: async () => JSON.stringify({ ergebnis: KOELN }) }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("zeigt vor der ersten Frage Strecken mit ihrer echten Antwort, je ein Tipp zur ganzen", async () => {
  render(Beispiele);
  const koeln = screen.getByRole("link", { name: /^Köln Hbf → Koblenz Hbf/ });
  expect(koeln.getAttribute("href")).toBe("/verbindung?von=K%C3%B6ln+Hbf&nach=Koblenz+Hbf");
  expect(screen.getAllByRole("link")).toHaveLength(3);
  expect((await screen.findAllByText(/Am verlässlichsten fährst du um|Alle Abfahrten sind etwa gleich/)).length).toBe(3);
});
