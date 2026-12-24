// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/svelte";
import Haltetafel from "./Haltetafel.svelte";
import { vergiss } from "../../lib/daten.ts";

afterEach(() => { cleanup(); vergiss(); vi.unstubAllGlobals(); });

const JETZT = Date.parse("2026-12-15T08:00:00+01:00") / 1000;
const antworte = (tafel: unknown, status = 200) => vi.stubGlobal("fetch", vi.fn(async (adresse: string) => {
  const d = adresse.startsWith("/karte/aufzuege") ? { anlagen: [{ typ: "Aufzug", beschreibung: "zu Gleis 3/4", grund: "Bauarbeiten", halte: ["Kirn"] }, { typ: "Aufzug", beschreibung: "woanders", halte: ["Mainz"] }] } : tafel;
  return new Response(JSON.stringify(d), { status: adresse.startsWith("/karte/aufzuege") ? 200 : status });
}));
const zeile = { soll: "2026-12-15T08:05:00+01:00", ist: "2026-12-15T08:08:00+01:00", verspaetung_min: 3, linie: "RE3", verkehr: "zug", richtung: "Mainz Hbf", ueber: [], steig: "", gleis: "2", status: "planmäßig", fahrt: "20261215-abc", linie_seite: "RE3 · vlexx" };

it("führt von der Linie zur ganzen Linie, vom Ziel zur Fahrt und nennt nur die Aufzüge dieses Bahnhofs", async () => {
  antworte({ zeilen: [zeile] });
  const onfahrt = vi.fn(), onlinie = vi.fn();
  render(Haltetafel, { halt: "Kirn", jetzt: JETZT, mitAufzuegen: true, onfahrt, onlinie, onschliessen: () => {} });
  await fireEvent.click(await screen.findByRole("button", { name: "RE3" }));
  await fireEvent.click(screen.getByRole("button", { name: /Mainz Hbf/ }));
  expect(onlinie).toHaveBeenCalledWith("RE3 · vlexx");
  expect(onfahrt).toHaveBeenCalledWith("20261215-abc");
  expect(await screen.findByText("Aufzug zu Gleis 3/4 geht nicht (Bauarbeiten)")).toBeTruthy();
  expect(screen.queryByText(/woanders/)).toBeNull();
  expect(screen.getByRole("link").getAttribute("href")).toBe("/ort/Kirn");
});

it("bietet mit einem älteren Server nichts zum Antippen an, was ins Leere führt", async () => {
  const { fahrt: _f, linie_seite: _l, ...alt } = zeile;
  antworte({ zeilen: [alt] });
  render(Haltetafel, { halt: "Kirn", jetzt: JETZT, onfahrt: () => {}, onlinie: () => {}, onschliessen: () => {} });
  await screen.findByText("RE3");
  expect(screen.getAllByRole("button").map((b) => b.getAttribute("aria-label"))).toEqual(["Schließen"]);
});

it("sagt, warum keine Abfahrten da sind", async () => {
  antworte({ fehler: "Den Bahnhof kennt der Fahrplan nicht." }, 400);
  render(Haltetafel, { halt: "Nirgendwo", jetzt: JETZT, onschliessen: () => {} });
  expect(await screen.findByText("Den Bahnhof kennt der Fahrplan nicht.")).toBeTruthy();
});
