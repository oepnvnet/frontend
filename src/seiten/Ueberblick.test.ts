// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/svelte";
import Ueberblick from "./Ueberblick.svelte";
import { vergiss } from "../lib/daten.ts";
import { geh } from "../lib/weg.svelte.ts";

interface Gefragt { adresse: string; frage: { von: string; bis: string; stunden?: number; dimensionen: string[] } }

// Ein Server, der „Heute“ als letzte 24 Stunden kennt (stunden_max) oder nicht. Er antwortet mit zwei Stunden.
function server({ stundenMax }: { stundenMax?: number }) {
  const fragen: Gefragt[] = [];
  vi.stubGlobal("fetch", async (adresse: string, init?: RequestInit) => {
    const frage = init?.body ? JSON.parse(init.body as string) : null;
    fragen.push({ adresse, frage });
    const antwort = (d: unknown) => ({ ok: true, status: 200, text: async () => (typeof d === "string" ? d : JSON.stringify(d)) });
    if (adresse === "/erkunden/verzeichnis") return antwort(stundenMax ? { stunden_max: stundenMax } : {});
    if (adresse === "/erkunden/orte") return antwort({ orte: [] });
    const kopf = "Halte,Halte mit Echtzeit,pünktlich,gefahren,ausgefallen,Pünktlichkeit %,Verspätung min,Ausfallquote %";
    if (frage.dimensionen.includes("tag")) return antwort(`Tag,Stunde,${kopf}\n2026-12-17,01 Uhr,100,100,90,100,0,90,1,0\n2026-12-16,23 Uhr,100,100,90,100,0,90,1,0\n`);
    return antwort(`Stunde,${kopf}\n00 Uhr,100,100,90,100,0,90,1,0\n01 Uhr,100,100,90,100,0,90,1,0\n`);
  });
  return fragen;
}

beforeEach(() => {
  vi.stubGlobal("scrollTo", () => {});
  vergiss(); // holeEinmal merkt sich das Verzeichnis sonst über die Tests hinweg
  geh("/");
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const pivots = (fragen: Gefragt[]) => fragen.filter((f) => f.adresse === "/erkunden/pivot").map((f) => f.frage);

describe("Heute im Überblick", () => {
  it("zeigt die letzten 24 Stunden, wenn der Server sie kennt", async () => {
    const fragen = server({ stundenMax: 48 });
    render(Ueberblick);
    expect(await screen.findByText(/In den letzten 24 Stunden/)).toBeTruthy();
    for (const p of pivots(fragen)) {
      expect(p.stunden).toBe(24);
      expect(p.dimensionen).toEqual(["tag", "stunde"]);
    }
    expect(fragen.find((f) => f.adresse === "/erkunden/orte")!.frage.stunden).toBe(24);
    expect(document.title).toBe("oepnv.net: Wie pünktlich fahren Bus und Bahn?");
  });

  it("zeigt den laufenden Kalendertag, solange der Server das Fenster nicht kennt", async () => {
    const fragen = server({ stundenMax: 0 });
    render(Ueberblick);
    expect(await screen.findByText(/Heute waren Bus und Bahn in Deutschland bisher/)).toBeTruthy();
    const p = pivots(fragen)[0];
    expect(p.stunden).toBeUndefined();
    expect(p.von).toBe(p.bis);
    expect(p.dimensionen).toEqual(["stunde"]);
  });

  it("nennt die gemeldeten Zeiten nur unter „So wurde gerechnet“, nicht in der Aussage", async () => {
    server({ stundenMax: 0 });
    const { container } = render(Ueberblick);
    await screen.findByText(/Heute waren Bus und Bahn in Deutschland bisher/);
    const details = container.querySelector("details");
    expect(details?.textContent).toMatch(/tatsächliche Zeit gemeldet/);
    const draussen = [...container.querySelectorAll<HTMLElement>(".links > *")].filter((e) => !e.contains(details) && e !== details);
    expect(draussen.map((e) => e.textContent).join(" ")).not.toMatch(/Echtzeit|gemeldet/);
  });
});
