// @vitest-environment jsdom
import { afterEach, expect, it } from "vitest";
import { cleanup, fireEvent, render } from "@testing-library/svelte";
import { flushSync } from "svelte";
import Fahrzeugtafel from "./Fahrzeugtafel.svelte";
import type { Fahrzeugdetail } from "../../lib/antworten.ts";
import { teilweise } from "../../lib/testhilfe.ts";

afterEach(cleanup);

const JETZT = 1_800_000_000;
// n Halte im Abstand von fünf Minuten, der erste vorbei; der dritte zwei Minuten später als geplant
const fahrt = (n: number): Fahrzeugdetail => teilweise({
  id: "x", linie: "184", art: "Bus", klasse: "bus", ziel: "Schenefeld, Busbetriebshof", echtzeit: true, verspaetung: 0,
  halte: Array.from({ length: n }, (_, i) => {
    const plan = JETZT + (i - 1) * 300 + 60, zeit = plan + (i === 2 ? 120 : 0);
    return { id: "h" + i, name: i === 3 ? "Schenefeld, Gorch-Fock-Straße" : "Halt " + i, an_soll: plan, an: zeit, ab_soll: plan, ab: zeit, status: "planmäßig" };
  }),
});
const zeige = (n: number) => render(Fahrzeugtafel, { fahrzeug: fahrt(n), detail: fahrt(n), jetzt: JETZT, onschliessen: () => {} }).container;

it("setzt Plan und erwartete Zeit in eine Spalte und lässt sie leer, wenn der Bus pünktlich ist", () => {
  const c = zeige(5);
  const zeilen = [...c.querySelectorAll<HTMLElement>(".halte li")];
  expect(zeilen).toHaveLength(4);
  // je Zeile genau zwei Spalten: Zeiten und Name, kein leeres Feld für die erwartete Zeit dazwischen
  for (const li of zeilen) expect([...li.children].map((e) => e.className.split(" ")[0])).toEqual(["zeiten", "name"]);
  expect(zeilen[0].querySelector<HTMLElement>(".neu")).toBeNull();
  expect(zeilen[1].querySelector<HTMLElement>(".zeiten .neu")?.textContent).toMatch(/^\d\d:\d\d$/);
});

it("lässt die Linie unter dem letzten Halt auslaufen, wenn hinter Alle Halte noch welche folgen", async () => {
  const c = zeige(14);
  expect(c.querySelectorAll<HTMLElement>(".halte li")).toHaveLength(8);
  expect(c.querySelector<HTMLElement>(".halte")!.classList.contains("weiter")).toBe(true);
  await fireEvent.click(c.querySelector<HTMLElement>(".verweis")!);
  flushSync();
  expect(c.querySelectorAll<HTMLElement>(".halte li")).toHaveLength(14);
  expect(c.querySelector<HTMLElement>(".halte")!.classList.contains("weiter")).toBe(false);
});

it("endet die Linie am letzten Halt, wenn keiner mehr folgt", () => {
  const c = zeige(6);
  expect(c.querySelector<HTMLElement>(".halte")!.classList.contains("weiter")).toBe(false);
});

it("stellt das Fahrzeug in eine Marke auf der Höhe der ersten Titelzeile", () => {
  const c = zeige(3);
  expect(c.querySelector<SVGElement>("header > .marke > svg.fahrzeug")).not.toBeNull();
});

it("zeigt eine ausgefallene Fahrt als Ausfall statt mit Verspätung, einen ausgelassenen Halt als „hält nicht“", () => {
  const f = fahrt(4), aus = f.halte.map((h) => ({ ...h, an: null, ab: null, status: "entfällt" }));
  const c = render(Fahrzeugtafel, { fahrzeug: f, detail: { ...f, ausgefallen: true, halte: aus }, jetzt: JETZT, onschliessen: () => {} }).container;
  expect(c.querySelector("header p")?.textContent).toBe("fällt aus");
  expect(c.textContent).not.toMatch(/pünktlich \S|hält nicht/);
  cleanup();
  const d = render(Fahrzeugtafel, { fahrzeug: f, detail: { ...f, halte: f.halte.map((h, i) => (i === 2 ? aus[2] : h)) }, jetzt: JETZT, onschliessen: () => {} }).container;
  expect([...d.querySelectorAll(".aus")].map((e) => e.textContent.replace(/\s+/g, " ").trim())).toEqual([expect.stringMatching(/Halt 2 hält nicht$/)]);
});
