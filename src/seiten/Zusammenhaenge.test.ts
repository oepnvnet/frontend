// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/svelte";
import Zusammenhaenge from "./Zusammenhaenge.svelte";
import { vergiss } from "../lib/daten.ts";
import { geh } from "../lib/weg.svelte.ts";
import { ZUSAMMENHAENGE } from "./zusammenhaenge/beispiel.ts";

const antworte = (status: number, d: unknown) => vi.stubGlobal("fetch", async () => ({ ok: status < 400, status, text: async () => JSON.stringify(d) }));

beforeEach(() => {
  vi.stubGlobal("scrollTo", () => {});
  vergiss();
  geh("/zusammenhaenge");
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("wechselt das Verkehrsmittel eines Themas in allen seinen Zeichnungen und in der Adresse, die übrigen bleiben", async () => {
  antworte(200, ZUSAMMENHAENGE);
  render(Zusammenhaenge);
  await screen.findByRole("heading", { level: 1, name: "Rund ums Heimspiel sind 13 von 100 Bussen am Stadion zu spät." });
  await fireEvent.click(within(screen.getByRole("radiogroup", { name: "Verkehrsmittel rund ums Heimspiel" })).getByRole("radio", { name: "Tram & U" }));
  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Rund ums Heimspiel sind 14 von 100 Trams und U-Bahnen am Stadion zu spät.");
  expect(screen.getByRole("img", { name: "14 von 100 zu spät, sonst 8" })).toBeTruthy();
  expect(screen.getByRole("img", { name: /^Zu spät von 100 Trams und U-Bahnen, nach Entfernung zum Stadion\. 0 bis 1 km: 17 von 100/ })).toBeTruthy();
  expect(screen.getByRole("heading", { level: 2, name: /^Bei Regen sind 21 von 100 Zügen/ })).toBeTruthy();
  expect(location.search).toBe("?spiel=stadtbahn");
});

// 404: noch nichts gerechnet, oder ein Server ohne diese Auswertung; eine leere Liste: nichts bestand die Prüfung
it.each([[404, { fehler: "Noch nichts ausgewertet.", art: "unbekannt" }], [200, { ...ZUSAMMENHAENGE, aussagen: [] }]])("sagt in einem Satz, dass die Tage noch nicht reichen (%i)", async (status, d) => {
  antworte(status, d);
  const { container } = render(Zusammenhaenge);
  await screen.findByRole("heading", { level: 1, name: /^Noch sind es zu wenige Tage/ });
  expect(container.querySelectorAll("section, details, p")).toHaveLength(0);
});

it("meldet eine Störung als Störung, nicht als zu wenige Tage", async () => {
  antworte(500, {});
  render(Zusammenhaenge);
  await waitFor(() => expect(screen.getByText(/Problem \(Fehler 500\)/)).toBeTruthy());
  expect(screen.queryByText(/zu wenige Tage/)).toBeNull();
});
