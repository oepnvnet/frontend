// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/svelte";
import { flushSync } from "svelte";
import { aufzeichnung, codeAdresse, fremdBetrieben } from "./aufzeichnung.ts";
import Fuss from "./Fuss.svelte";
import { geh } from "./weg.svelte.ts";
import { teilweise } from "./testhilfe.ts";

const ZAHLEN = {
  aufzeichnung_ab: "2026-10-06T02:09:03.831+02:00", zeilen_gesamt: 4232714226, zeilen_je_s: 176.2, alter_s: 10,
  fahrplan: { fahrten: 3637513, halte: 548970 },
  tabellen: [{ name: "echtzeit_aenderung", zeilen: 1253242540 }, { name: "ankunft", zeilen: 1057453825 }],
};

beforeEach(() => {
  vi.stubGlobal("fetch", async () => ({ ok: true, status: 200, text: async () => JSON.stringify(ZAHLEN) }));
  vi.stubGlobal("scrollTo", () => {});
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  document.head.querySelector<HTMLElement>('meta[name="quellcode"]')?.remove();
});

function meta(inhalt: string) {
  const m = document.createElement("meta");
  m.name = "quellcode"; m.content = inhalt;
  document.head.append(m);
}


it("zeigt den Hinweis aus der Lizenz mit Verweis auf den Server, wo jemand anderes die Software betreibt", () => {
  render(Fuss, { host: "bahn.example.org" });
  expect(screen.getByText(/Betrieben mit/)).toBeTruthy();
  expect(screen.getByRole("link", { name: "oepnv.net" }).getAttribute("href")).toBe("https://github.com/oepnvnet/server");
});

it("zeigt den Hinweis nicht auf oepnv.net und nicht beim Entwickeln auf localhost", () => {
  for (const host of ["oepnv.net", "next.oepnv.net", "localhost"]) {
    render(Fuss, { host });
    expect(screen.queryByText(/Betrieben mit/)).toBeNull();
    expect(screen.getByText(/oepnv.net ist freie Software/)).toBeTruthy();
    cleanup();
  }
});

it("braucht den Hinweis nur, wo die Seite nicht auf oepnv.net läuft", () => {
  expect(fremdBetrieben("oepnv.net")).toBe(false);
  expect(fremdBetrieben("next.oepnv.net")).toBe(false);
  expect(fremdBetrieben("localhost")).toBe(false);
  expect(fremdBetrieben("127.0.0.1")).toBe(false);
  expect(fremdBetrieben("bahn.example.org")).toBe(true);
  expect(fremdBetrieben("oepnv.network")).toBe(true);
  expect(fremdBetrieben("nicht-oepnv.net.example.org")).toBe(true);
});

it("führt auf oepnv.net mit einem Verweis zu allen Projekten auf GitHub", () => {
  expect(codeAdresse("oepnv.net", "https://github.com/oepnvnet/server/tree/v0.10.0")).toBe("https://github.com/oepnvnet");
  expect(codeAdresse("next.oepnv.net", "")).toBe("https://github.com/oepnvnet");
});

it("führt bei anderen Betreibern zum Code ihrer laufenden Version, wie der Server ihn nennt", () => {
  expect(codeAdresse("bahn.example.org", "https://example.org/meine-fassung")).toBe("https://example.org/meine-fassung");
  expect(codeAdresse("bahn.example.org", "%%QUELLCODE%%")).toBe("https://github.com/oepnvnet");
  meta("https://example.org/meine-fassung");
  render(Fuss, { host: "bahn.example.org" });
  expect(screen.getByRole("link", { name: "Code auf GitHub" }).getAttribute("href")).toBe("https://example.org/meine-fassung");
});

it("zeigt die aktuelle Seite auf der Linie, ein Ort zählt zum Überblick", () => {
  geh("/zahlen");
  render(Fuss);
  expect(screen.getByRole("link", { name: "Zahlen" }).getAttribute("aria-current")).toBe("page");
  geh("/ort/Bonn%20Hbf"); flushSync();
  expect(screen.getByRole("link", { name: "Überblick" }).getAttribute("aria-current")).toBe("page");
  expect(screen.getByRole("link", { name: "Zahlen" }).getAttribute("aria-current")).toBeNull();
});

it("führt zu oepnv.net auf Bluesky und Instagram", () => {
  render(Fuss);
  const bluesky = screen.getByRole("link", { name: "oepnv.net auf Bluesky" });
  const instagram = screen.getByRole("link", { name: "oepnv.net auf Instagram" });
  expect(bluesky.getAttribute("href")).toBe("https://bsky.app/profile/oepnv.net");
  expect(instagram.getAttribute("href")).toBe("https://www.instagram.com/oepnvnet");
  expect(bluesky.getAttribute("rel")).toBe("me noopener");
});

it("sagt Vorlesern die Uhrzeit", () => {
  const { container } = render(Fuss);
  expect(container.querySelector<SVGElement>("svg.uhr")!.getAttribute("aria-label")).toMatch(/^Es ist \d\d:\d\d Uhr in Deutschland$/);
});

it("zählt die Einträge ab dem Stand des Servers mit seiner Rate weiter", () => {
  expect(aufzeichnung(teilweise(ZAHLEN), 0)).toEqual({ seit: "6. Oktober 2026", eintraege: 4232715988, jeSekunde: 176, halte: 1057453825 });
  expect(aufzeichnung(teilweise(ZAHLEN), 100)!.eintraege).toBe(4232733608);
  expect(aufzeichnung(teilweise({}), 0)).toBeNull();
  expect(aufzeichnung(teilweise({ zeilen_gesamt: 5 }), 3)).toMatchObject({ seit: "", eintraege: 5, jeSekunde: 0, halte: 0 });
});

it("sagt in Alltagsworten, was gesammelt ist, woher es kommt und dass der Code offen ist", async () => {
  render(Fuss);
  expect(await screen.findByText(/Angaben seit dem 6\. Oktober 2026: Fahrpläne, Verspätungen, Ausfälle, Aufzüge und Leihräder\./)).toBeTruthy();
  const text = document.querySelector("footer")!.textContent.replace(/\s+/g, " ");
  expect(text).toMatch(/DELFI \(Lizenz CC BY 4\.0\)/);
  expect(text).toMatch(/© OpenStreetMap-Mitwirkende \(Lizenz ODbL\)/);
  expect(screen.getByRole("heading", { name: "Offen für alle" })).toBeTruthy();
  expect(text).toMatch(/Jeder darf den Code lesen, prüfen und selbst betreiben \(Lizenz AGPL-3\.0\)/);
  // Zahlen, mit denen niemand etwas anfangen kann, stehen nicht da
  for (const wort of ["Datenpunkte", "Fassung", "Bausteine", "Quellcode", "Echtzeit", "Der Fahrplan kennt", "Jede Sekunde", "Darunter sind"]) {
    expect(document.body.textContent).not.toContain(wort);
  }
  // Ein Verweis auf den Code, keine Reihe von Projekten
  expect(screen.getAllByRole("link").filter((a) => a.getAttribute("href")?.startsWith("https://github.com/oepnvnet")).map((a) => a.textContent))
    .toEqual(["Code auf GitHub"]);
});

it("holt jede Minute und beim Zurückkehren in den Reiter eine frische Zählung", async () => {
  vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
  const gefragt: string[] = [];
  vi.stubGlobal("fetch", async (a: string) => {
    gefragt.push(String(a));
    const d = String(a).startsWith("/start/live") ? { zeilen_gesamt: 4232800000, zeilen_je_s: 200 } : ZAHLEN;
    return { ok: true, status: 200, text: async () => JSON.stringify(d) };
  });
  try {
    render(Fuss);
    await screen.findByText(/Angaben seit dem/);
    expect(gefragt.filter((a) => a.startsWith("/start/live"))).toHaveLength(0);
    document.dispatchEvent(new Event("visibilitychange"));
    expect(gefragt.filter((a) => a.startsWith("/start/live"))).toHaveLength(1);
    vi.advanceTimersByTime(60_000);
    expect(gefragt.filter((a) => a.startsWith("/start/live"))).toHaveLength(2);
  } finally {
    vi.useRealTimers();
  }
});

it("sagt es, wenn der Stand nicht abrufbar ist, und zeigt den Rest trotzdem", async () => {
  vi.stubGlobal("fetch", async () => ({ ok: false, status: 503, text: async () => "" }));
  render(Fuss);
  expect(await screen.findByText("Wie viel gesammelt ist, lässt sich gerade nicht laden.")).toBeTruthy();
  expect(screen.getByText(/oepnv.net ist freie Software/)).toBeTruthy();
});
