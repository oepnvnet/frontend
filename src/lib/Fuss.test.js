import { afterEach, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/svelte";
import Fuss from "./Fuss.svelte";

afterEach(() => { cleanup(); document.head.querySelector('meta[name="quellcode"]')?.remove(); });

function meta(inhalt) {
  const m = document.createElement("meta");
  m.name = "quellcode"; m.content = inhalt;
  document.head.append(m);
}

it("zeigt den Hinweis aus der Lizenz mit Verweis auf den Server", () => {
  render(Fuss);
  expect(screen.getByText(/Betrieben mit/)).toBeTruthy();
  expect(screen.getByRole("link", { name: "oepnv.net" }).getAttribute("href")).toBe("https://github.com/oepnvnet/server");
});

it("führt beim Quellcode zur Fassung, die der Server nennt", () => {
  meta("https://example.org/meine-fassung");
  render(Fuss);
  expect(screen.getByRole("link", { name: "Quellcode" }).getAttribute("href")).toBe("https://example.org/meine-fassung");
});

it("nimmt ohne brauchbare Angabe den Quellcode des Servers", () => {
  meta("%%QUELLCODE%%");
  render(Fuss);
  expect(screen.getByRole("link", { name: "Quellcode" }).getAttribute("href")).toBe("https://github.com/oepnvnet/server");
});
