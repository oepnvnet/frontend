// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/svelte";
import Api from "./Api.svelte";
import { fragen, lesbar } from "./api/api.ts";
import { BESCHREIBUNG, DATEN } from "./api/beispiel.ts";
import { vergiss } from "../lib/daten.ts";

const kopiert: string[] = [];
let datenStatus = 200, beschreibung = BESCHREIBUNG;

beforeEach(() => {
  vergiss();
  kopiert.length = 0;
  datenStatus = 200;
  beschreibung = BESCHREIBUNG;
  vi.stubGlobal("fetch", async (adresse: string) => {
    const status = adresse.endsWith("/daten") ? datenStatus : 200;
    return { ok: status < 400, status, text: async () => JSON.stringify(adresse.endsWith("/daten") ? (status < 400 ? DATEN : { fehler: "Zu viele Fragen." }) : beschreibung) };
  });
  Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async (t: string) => { kopiert.push(t); } } });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("zeigt je Frage den Aufruf, ihre Angaben und die echte Antwort, wie der Server sie beschreibt", async () => {
  const { container } = render(Api);
  const frage = (await screen.findByText("Was fährt an einem Halt?")).closest("details")!;
  expect([...container.querySelectorAll("summary")].map((s) => s.textContent!.trim())).toEqual(["Wie heißt der Halt?", "Was fährt an einem Halt?"]);
  expect(within(frage).getByRole("link", { name: "Im Browser öffnen", hidden: true }).getAttribute("href")).toBe(`${location.origin}/api/v1/abfahrten?halt=K%C3%B6ln%20Hbf`);
  expect(within(frage).getByText("Nur dieses Verkehrsmittel: zug, bus.")).toBeTruthy();
  expect(within(frage).getByText("Bahnhof oder Haltestelle. Muss dabei sein.")).toBeTruthy();
  expect(within(frage).queryByText("anzahl")).toBeNull();
  expect(frage.querySelector("pre")!.textContent).toContain('"zug": "ICE 618"');
  expect(screen.getByText(/60 Fragen je Minute/)).toBeTruthy();
});

it("kopiert die Adresse, wie man sie eintippt", async () => {
  render(Api);
  const frage = (await screen.findByText("Was fährt an einem Halt?")).closest("details")!;
  await fireEvent.click(within(frage).getByRole("button", { name: "Kopieren", hidden: true }));
  expect(kopiert).toEqual([`${location.origin}/api/v1/abfahrten?halt=Köln+Hbf`]);
});

it("markiert den Text, wenn der Browser das Kopieren nicht zulässt", async () => {
  Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async () => { throw new Error("nein"); } } });
  render(Api);
  const frage = (await screen.findByText("Was fährt an einem Halt?")).closest("details")!;
  await fireEvent.click(within(frage).getByRole("button", { name: "Kopieren", hidden: true }));
  await screen.findByText("Markiert, kopier es von Hand");
  expect(String(getSelection())).toContain("/api/v1/abfahrten?halt=Köln+Hbf");
});

it("nennt je Quelle, was woher kommt und unter welcher Lizenz", async () => {
  const { container } = render(Api);
  await screen.findByRole("heading", { name: "So nennst du die Quellen" });
  expect(screen.getByText("Daten: oepnv.net, aus Daten von DELFI")).toBeTruthy();
  expect([...container.querySelectorAll(".quellen dd")].map((d) => d.textContent)).toEqual(["Fahrplan (CC BY); Echtzeit (CC BY-SA)", "Gleise (Lizenz vom Anbieter nicht angegeben)"]);
});

it("nennt Lizenz und Quellen auch, wenn sie gerade nicht zu bekommen sind, aus dem Beispiel der Beschreibung", async () => {
  datenStatus = 429;
  const { get } = BESCHREIBUNG.paths["/api/v1/suche"];
  beschreibung = { ...BESCHREIBUNG, paths: { ...BESCHREIBUNG.paths, "/api/v1/daten": { get: { ...get, operationId: "daten", summary: "Woher?", responses: { "200": { content: { "application/json": { example: { ...DATEN } } } } } } } } };
  render(Api);
  await screen.findByRole("heading", { name: "So nennst du die Quellen" });
  expect(screen.getByText("Daten: oepnv.net, aus Daten von DELFI")).toBeTruthy();
});

it("schreibt JSON so, dass es wieder dasselbe JSON ist, kleine Teile in einer Zeile", () => {
  const wert = { a: [], b: [1, null], c: [{ x: "ü", y: { z: { k: 1, l: null } } }], d: {} };
  expect(JSON.parse(lesbar(wert))).toEqual(wert);
  expect(lesbar(wert)).toContain('"y": {\n');
  expect(lesbar(wert)).toContain('"z": { "k": 1, "l": null }');
});

it("folgt der Reihenfolge des Servers", () => {
  expect(fragen(BESCHREIBUNG, "").map((f) => f.name)).toEqual(["suche", "abfahrten"]);
});
