// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/svelte";
import Stoerung from "./Stoerung.svelte";

beforeEach(() => vi.stubGlobal("fetch", async () => ({ ok: true, status: 200, text: async () => "{}" })));
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

it("zeigt die fehlende Adresse als ausgefallene Fahrt der Linie 404 und führt zum Überblick", () => {
  const { container } = render(Stoerung, { adresse: "/fahrplan/alt" });
  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Diese Seite fällt aus.");
  const fahrt = container.querySelector<HTMLElement>(".fahrt");
  expect(fahrt!.classList.contains("aus")).toBe(true);
  expect(fahrt!.textContent).toContain("404");
  expect(fahrt!.textContent).toContain("/fahrplan/alt");
  expect(fahrt!.textContent).toContain("fiel aus");
  expect(screen.getByRole("link", { name: "Zum Überblick" }).getAttribute("href")).toBe("/");
  expect(screen.queryByRole("button", { name: "Noch einmal versuchen" })).toBeNull();
});

it("bietet bei einem Fehler den neuen Versuch an und zeigt keine Fahrt", async () => {
  const nochmal = vi.fn();
  const { container } = render(Stoerung, { art: "fehler", nochmal });
  expect(screen.getByRole("heading", { level: 1 }).textContent).toContain("Betriebsstörung");
  expect(container.querySelector<HTMLElement>(".fahrt")).toBeNull();
  await fireEvent.click(screen.getByRole("button", { name: "Noch einmal versuchen" }));
  expect(nochmal).toHaveBeenCalledOnce();
  expect(screen.getByRole("link", { name: "Zum Überblick" })).toBeTruthy();
});

it("bringt Soll und Ist mit einem Klick zusammen und wieder auseinander", async () => {
  render(Stoerung);
  const bild = screen.getByRole("button", { name: "Soll und Ist zusammenbringen" });
  expect(bild.getAttribute("aria-pressed")).toBe("false");
  await fireEvent.click(bild);
  expect(bild.getAttribute("aria-pressed")).toBe("true");
  await fireEvent.click(bild);
  expect(bild.getAttribute("aria-pressed")).toBe("false");
});
