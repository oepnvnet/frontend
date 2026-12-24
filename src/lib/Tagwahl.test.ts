// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/svelte";
import Tagwahl from "./Tagwahl.svelte";
import { geh } from "./weg.svelte.ts";
import { tag } from "./zeit.ts";

beforeEach(() => {
  vi.stubGlobal("scrollTo", () => {});
  vi.stubGlobal("fetch", async () => new Response(JSON.stringify({ datenstand: { von: "2026-11-30", bis: "2026-12-23" } })));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("wählt einen Tag im Kalender auf Deutsch und schreibt ihn in die Adresse", async () => {
  geh("/");
  render(Tagwahl);
  expect(screen.getByRole("radio", { name: "Heute" }).getAttribute("aria-checked")).toBe("true");
  const feld = screen.getByRole("combobox");
  await fireEvent.input(feld, { target: { value: "01.12.2026" } });
  await fireEvent.change(feld);
  expect(location.search).toBe("?tag=2026-12-01");
  expect(screen.getByRole("radio", { name: "Heute" }).getAttribute("aria-checked")).toBe("false");
});

it("nimmt den heutigen Tag aus dem Kalender als Heute", async () => {
  geh("/?tag=2026-12-01");
  render(Tagwahl);
  const [j, m, t] = tag(0).split("-");
  const feld = screen.getByRole("combobox");
  await fireEvent.input(feld, { target: { value: `${t}.${m}.${j}` } });
  await fireEvent.change(feld);
  expect(location.search).toBe("");
});

it("sagt, dass ein Tag in der Zukunft noch kommt, statt still heute zu zeigen", () => {
  geh("/ort/Köln?tag=2099-01-05");
  render(Tagwahl);
  expect(screen.getByRole("status").textContent).toBe("Der 5. Januar 2099 kommt erst noch. Hier siehst du heute.");
  expect(screen.getByRole("radio", { name: "Heute" }).getAttribute("aria-checked")).toBe("true");
});

it("nimmt keinen Tag vor dem ersten mit Daten und nennt ihn", async () => {
  geh("/");
  render(Tagwahl);
  await new Promise((r) => setTimeout(r, 0));
  const feld = screen.getByRole("combobox");
  await fireEvent.input(feld, { target: { value: "20.11.2026" } });
  await fireEvent.change(feld);
  expect(location.search).toBe("");
  expect(screen.getByText("Wähle einen Tag ab dem 30.11.2026.")).toBeTruthy();
});
