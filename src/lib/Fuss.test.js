import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/svelte";
import { flushSync } from "svelte";
import { aufzeichnung } from "./aufzeichnung.js";
import Fuss from "./Fuss.svelte";
import { zeiger } from "./uhr.js";
import { geh } from "./weg.svelte.js";

const ZAHLEN = {
  aufzeichnung_ab: "2026-10-06T02:09:03.831+02:00", zeilen_gesamt: 4232714226, zeilen_je_s: 176.2, alter_s: 10,
  fahrplan: { fahrten: 3637513, halte: 548970 },
  echtzeit: [{ quelle: "a", aenderungen: 5 }, { quelle: "b", aenderungen: 0 }, { quelle: "c", aenderungen: 9 }],
};

beforeEach(() => {
  vi.stubGlobal("fetch", async () => ({ ok: true, status: 200, text: async () => JSON.stringify(ZAHLEN) }));
  vi.stubGlobal("scrollTo", () => {});
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  document.head.querySelector('meta[name="quellcode"]')?.remove();
});

function meta(inhalt) {
  const m = document.createElement("meta");
  m.name = "quellcode"; m.content = inhalt;
  document.head.append(m);
}

const halt = (c) => c.querySelector(".halte").style.getPropertyValue("--halt").trim();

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

it("stellt die Scheibe an den Halt der aktuellen Seite, ein Ort zählt zum Überblick", () => {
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

it("zählt die Einträge ab dem Stand des Servers mit seiner Rate weiter", () => {
  expect(aufzeichnung(ZAHLEN, 0)).toEqual({ seit: "6. Oktober 2026", eintraege: 4232715988, jeSekunde: 176, fahrten: 3637513, halte: 548970, quellen: 2 });
  expect(aufzeichnung(ZAHLEN, 100).eintraege).toBe(4232733608);
  expect(aufzeichnung({}, 0)).toBeNull();
  expect(aufzeichnung({ zeilen_gesamt: 5 }, 3)).toMatchObject({ seit: "", eintraege: 5, jeSekunde: 0, quellen: 0 });
});

it("zeigt den Stand der Aufzeichnung, die Quellen der Daten und die drei Projekte", async () => {
  render(Fuss);
  expect(await screen.findByText(/Datenpunkte seit dem 6\. Oktober 2026/)).toBeTruthy();
  expect(screen.getByText(/3\.637\.513 Fahrten an 548\.970 Halten, Echtzeit kommt gerade aus 2 Quellen/)).toBeTruthy();
  expect(screen.getByText(/DELFI \(CC BY 4\.0\)/)).toBeTruthy();
  for (const [name, ziel] of [["Server", "server"], ["Oberfläche", "frontend"], ["Bausteine", "style"]]) {
    expect(screen.getByRole("link", { name }).getAttribute("href")).toBe("https://github.com/oepnvnet/" + ziel);
  }
});

it("sagt es, wenn der Stand nicht abrufbar ist, und zeigt den Rest trotzdem", async () => {
  vi.stubGlobal("fetch", async () => ({ ok: false, status: 503, text: async () => "" }));
  render(Fuss);
  expect(await screen.findByText("Der Stand der Aufzeichnung ist gerade nicht abrufbar.")).toBeTruthy();
  expect(screen.getByText(/Betrieben mit/)).toBeTruthy();
});
