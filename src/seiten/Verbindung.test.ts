// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/svelte";
import Verbindung from "./Verbindung.svelte";
import { vergiss } from "../lib/daten.ts";
import { geh } from "../lib/weg.svelte.ts";

beforeEach(() => {
  vi.stubGlobal("scrollTo", () => {});
  vergiss();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("rechnet ohne eigene Frage das Beispiel und sagt, dass es eins ist", async () => {
  const gefragt: string[] = [];
  vi.stubGlobal("fetch", async (adresse: string) => {
    gefragt.push(String(adresse));
    return new Response(JSON.stringify({ fertig: true, abfahrten: [], tage: [], tagesart: "werktag", hinweise: [] }));
  });
  geh("/verbindung");
  render(Verbindung);
  expect(await screen.findByText(/Trag oben deine eigene Strecke ein/)).toBeTruthy();
  await vi.waitFor(() => expect(gefragt.some((a) => a.startsWith("/reise/zeiten?") && a.includes("von=K%C3%B6ln+Hbf") && a.includes("nach=Koblenz+Hbf"))).toBe(true));
});

it("zeigt die Tage als Halte der Strecke und danach die Antwort", async () => {
  const ergebnis = { von: { eingabe: "Köln Hbf", name: "Köln Hbf", auch: [{ eingabe: "halt:1", name: "Neukölln, Bf", gemeinde: "Berlin" }] }, nach: { eingabe: "Koblenz Hbf", name: "Koblenz Hauptbahnhof" }, tagesart: "werktag", tage: ["2026-12-14", "2026-12-15"], hinweise: [], abfahrten: [
    { ab: "06:30", fahrten: [{ tag: "2026-12-14", zug_ab: "06:32", linie: "RE5", soll_min: 70, ist_min: 70 }, { tag: "2026-12-15", zug_ab: "06:32", linie: "RE5", soll_min: 70, ist_min: 72 }] },
  ] };
  let gib: ((antwort: Response) => void) | undefined;
  vi.stubGlobal("fetch", () => new Promise((r) => (gib = r)));
  geh("/verbindung?von=K%C3%B6ln+Hbf&nach=Koblenz+Hbf&tage=alle");
  const { container } = render(Verbindung);
  await vi.waitFor(() => expect(gib).toBeTypeOf("function"));
  gib!(new Response([
    JSON.stringify({ schritt: "Tage", tage: ["2026-12-14", "2026-12-15"] }),
    JSON.stringify({ schritt: "Tag", tag: "2026-12-14", tag_anteil: 1, anteil: 0.5 }),
    JSON.stringify({ ergebnis }),
  ].join("\n")));
  // Die Strecke hat einen Halt je Tag und zeigt am Ende beide als nachgefahren
  await vi.waitFor(() => expect(container.querySelector<HTMLElement>('[role="progressbar"]')?.getAttribute("aria-valuemax")).toBe("2"));
  expect(container.querySelector<HTMLElement>('[role="progressbar"]')!.getAttribute("aria-valuenow")).toBe("2");
  // Die Antwort kommt, sobald die Scheibe am letzten Halt ist
  await vi.waitFor(() => expect(container.querySelector<HTMLElement>(".antwort h2")).not.toBeNull(), { timeout: 4500 });
  expect(container.querySelector<HTMLElement>('[role="progressbar"]')).toBeNull();
  // Von wo nach wo gerechnet wurde, steht dabei
  expect(container.querySelector(".orte")!.textContent.trim()).toBe("Köln Hbf → Koblenz Hauptbahnhof");
  // Heißt eine andere Stadt auch so, führt ein Verweis zu ihr
  expect(screen.getByRole("link", { name: "Berlin" }).getAttribute("href")).toBe("/verbindung?von=Neuk%C3%B6lln%2C+Bf&nach=Koblenz+Hbf&tage=alle");
}, 8000);

it("rechnet nicht, wenn in der Adresse Start und Ziel gleich sind, und sagt es am Feld", async () => {
  const fetch = vi.fn(() => new Promise(() => {}));
  vi.stubGlobal("fetch", fetch);
  geh("/verbindung?von=K%C3%B6ln+Hbf&nach=K%C3%B6ln+Hbf");
  const { container } = render(Verbindung);
  expect(await screen.findByText("Start und Ziel sind gleich. Wähl ein anderes Ziel.")).toBeTruthy();
  expect(container.querySelector('[role="progressbar"]')).toBeNull();
  expect(fetch).not.toHaveBeenCalled();
});
