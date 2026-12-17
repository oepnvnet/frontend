import { zeiger } from "./uhr.js";
import { geh } from "./weg.svelte.js";
import { flushSync } from "svelte";
import { fireEvent } from "@testing-library/svelte";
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


const halt = (c) => c.querySelector(".halte").style.getPropertyValue("--halt").trim();

it("stellt die Scheibe an den Halt der aktuellen Seite, ein Ort zählt zum Überblick", () => {
  globalThis.scrollTo = () => {};
  geh("/zahlen");
  const { container } = render(Fuss);
  expect(halt(container)).toBe("2");
  expect(screen.getByRole("link", { name: "Zahlen" }).getAttribute("aria-current")).toBe("page");
  geh("/ort/Bonn%20Hbf"); flushSync();
  expect(halt(container)).toBe("0");
  expect(screen.getByRole("link", { name: "Zahlen" }).getAttribute("aria-current")).toBeNull();
});

it("fährt die Scheibe zu dem Halt, auf den man zeigt, und danach zurück", async () => {
  geh("/");
  const { container } = render(Fuss);
  await fireEvent.pointerEnter(screen.getByRole("link", { name: "Reise" }));
  expect(halt(container)).toBe("1");
  await fireEvent.pointerLeave(container.querySelector(".halte"));
  expect(halt(container)).toBe("0");
  await fireEvent.focus(screen.getByRole("link", { name: "Zahlen" }));
  expect(halt(container)).toBe("2");
});

it("stellt die Zeiger wie eine Bahnhofsuhr, in deutscher Zeit", () => {
  const z = zeiger(new Date("2026-12-17T14:30:29.250Z")); // 15:30 in Deutschland
  expect(z.text).toBe("15:30");
  expect(z.stunde).toBe(105);
  expect(z.minute).toBe(180);
  expect(z.sekunde).toBe(180);
  expect(zeiger(new Date("2026-06-17T22:05:59.000Z")).text).toBe("00:05"); // Sommerzeit
  expect(zeiger(new Date("2026-12-17T14:30:59.000Z")).sekunde).toBe(360); // wartet oben auf die volle Minute
});

it("sagt Vorlesern die Uhrzeit", () => {
  const { container } = render(Fuss);
  expect(container.querySelector("svg.uhr").getAttribute("aria-label")).toMatch(/^Es ist \d\d:\d\d Uhr in Deutschland$/);
});
