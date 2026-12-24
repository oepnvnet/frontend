// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/svelte";
import Beispiele from "./Beispiele.svelte";
import { vergiss } from "../../lib/daten.ts";
import { KOELN } from "./beispiel.ts";

beforeEach(() => {
  vergiss();
  // Der Server hat jede Strecke schon gerechnet: die erste Antwort trägt das Ergebnis
  vi.stubGlobal("fetch", async () => ({ ok: true, status: 200, text: async () => JSON.stringify({ ergebnis: KOELN }) }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("zeigt vor der ersten Frage Strecken mit ihren empfohlenen Abfahrten als Zeilen, jede führt zur ganzen Antwort", async () => {
  const { container } = render(Beispiele);
  const koeln = screen.getByRole("link", { name: /^Köln Hbf → Koblenz Hbf$/ });
  expect(koeln.getAttribute("href")).toBe("/verbindung?von=K%C3%B6ln+Hbf&nach=Koblenz+Hbf");
  // KOELN empfiehlt RB24 und RE5: je Strecke zwei Zeilen in der Form der Rangliste, ohne Knopf zum Aufklappen
  await vi.waitFor(() => expect(container.querySelectorAll<HTMLElement>(".abfahrt")).toHaveLength(6));
  const zeile = container.querySelector<HTMLElement>(".abfahrt a.kopf");
  expect(zeile!.getAttribute("href")).toBe(koeln.getAttribute("href"));
  expect(zeile!.textContent).toContain("06:32");
  expect(zeile!.textContent).toContain("13 von 13 pünktlich");
  expect(zeile!.querySelector<HTMLElement>(".zeit.empfohlen")).not.toBeNull();
  expect(container.querySelector<HTMLElement>(".abfahrt button")).toBeNull();
});
