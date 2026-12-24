// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/svelte";
import Ort from "./Ort.svelte";
import { vergiss } from "../lib/daten.ts";
import { geh } from "../lib/weg.svelte.ts";

// Köln Hbf um 19:22 Uhr: ausgewertet ist erst bis 16 Uhr, die Tafel kennt jede Stunde
const ABFRAGE = {
  kacheln: [{ kennzahl: "puenktlichkeit", wert: 80 }], halte: 900, mit_echtzeit: 880, hinweise: null,
  listen: [{ dimension: "gattung", eintraege: [{ wert: "RE", halte: 400 }, { wert: "Bus", halte: 400 }] }],
  verlauf: Array.from({ length: 17 }, (_, h) => ({ wert: `2026-12-24 ${String(h).padStart(2, "0")}`, kennzahl: 80, halte: 50, mit_echtzeit: 50 })),
};
let tafeln: URLSearchParams[];
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-24T19:22:00+01:00"));
  vergiss();
  tafeln = [];
  vi.stubGlobal("scrollTo", () => {});
  vi.stubGlobal("fetch", async (adresse: string, init?: RequestInit) => {
    const u = new URL(adresse, "http://x");
    if (u.pathname === "/karte/tafel") { tafeln.push(u.searchParams); return new Response(JSON.stringify({ zeilen: [] })); }
    if (u.pathname === "/erkunden/verzeichnis") return new Response(JSON.stringify({ stunden_max: 48 }));
    if (u.pathname === "/erkunden/abfrage") return new Response(JSON.stringify(JSON.parse(String(init?.body)).filter[0].dimension === "bahnhof" ? ABFRAGE : { ...ABFRAGE, halte: 0 }));
    return new Response(JSON.stringify({ fehler: "gibt es hier nicht", art: "eingabe" }), { status: 400 });
  });
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.useRealTimers(); });

const stunden = () => tafeln.slice(-3).map((q) => q.get("zeit")!.slice(11, 13));

it("zeigt auf der Tafel, was jetzt fährt, und jede gewählte Stunde, auch wenn sie noch nicht ausgewertet ist", async () => {
  geh("/ort/K%C3%B6ln%20Hbf");
  render(Ort);
  await vi.waitFor(() => expect(tafeln).toHaveLength(3));
  expect(stunden()).toEqual(["19", "20", "21"]);
  await fireEvent.click(screen.getByRole("button", { name: /^18 Uhr/ }));
  await vi.waitFor(() => expect(tafeln).toHaveLength(6));
  expect(stunden()).toEqual(["17", "18", "19"]);
  expect(location.search).toBe("?stunde=17");
});

it("liest Ankunft und Bus und Tram aus der Adresse und schreibt die Wahl hinein", async () => {
  geh("/ort/K%C3%B6ln%20Hbf?tafel=an&verkehr=strasse");
  render(Ort);
  await vi.waitFor(() => expect(tafeln).toHaveLength(3));
  expect(tafeln[0].get("art")).toBe("an");
  expect(tafeln[0].get("verkehr")).toContain("bus");
  await fireEvent.click(screen.getByRole("radio", { name: "Abfahrt" }));
  await fireEvent.click(screen.getByRole("radio", { name: "Alle" }));
  expect(location.search).toBe("?verkehr=alle");
});
