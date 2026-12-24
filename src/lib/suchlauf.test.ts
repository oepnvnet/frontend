import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { baueSuche, LAEDT_NACH, RUHE } from "./suchlauf.ts";
import type { Suchgruppe } from "@oepnvnet/style";

// Jede Anfrage bleibt offen, bis der Test sie beantwortet
let offen: Record<string, { gib: (status: number, daten: object) => void; signal: AbortSignal }>;
beforeEach(() => {
  vi.useFakeTimers();
  offen = {};
  vi.stubGlobal("fetch", (_: string, { body, signal }: { body: string; signal: AbortSignal }) => new Promise((ok, nein) => {
    const { dimension, suche } = JSON.parse(body);
    signal.addEventListener("abort", () => nein(new DOMException("weg", "AbortError")));
    offen[`${dimension} ${suche}`] = { signal, gib: (status, daten) => ok(new Response(JSON.stringify(daten), { status })) };
  }));
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

function baue() {
  const stand: { gruppen: Suchgruppe[]; hinweis: string; meldungen: number } = { gruppen: [], hinweis: "", meldungen: 0 };
  const art = (dimension: string, name: string) => ({ dimension, name, je: 2, umlaute: dimension === "bahnhof", eintrag: (w: { wert: string }) => ({ name: w.wert }) });
  const suche = baueSuche({ arten: [art("bahnhof", "Halte"), art("zugnummer", "Züge")], frage: () => ({}), melde: (g, h) => { stand.gruppen = g; stand.hinweis = h; stand.meldungen++; } });
  const kurz = () => stand.gruppen.map((g) => `${g.name}: ${g.eintraege.map((e) => e.name).join(",")}${g.hinweis ?? ""}`);
  return { stand, suche, kurz };
}

it("zeigt jede Gruppe, sobald sie da ist, und sagt, welche noch lädt und welche fehlt", async () => {
  const { suche, kurz } = baue();
  suche("köln");
  await vi.advanceTimersByTimeAsync(RUHE);
  offen["bahnhof köln"].gib(200, { werte: [{ wert: "Köln Hbf" }, { wert: "Köln Süd" }, { wert: "Köln West" }] });
  await vi.advanceTimersByTimeAsync(0);
  expect(kurz()).toEqual(["Halte: Köln Hbf,Köln Süd"]);
  await vi.advanceTimersByTimeAsync(LAEDT_NACH);
  expect(kurz()).toEqual(["Halte: Köln Hbf,Köln Süd", "Züge: Sucht noch …"]);
  offen["zugnummer köln"].gib(422, { fehler: "zu groß" });
  await vi.advanceTimersByTimeAsync(0);
  expect(kurz()).toEqual(["Halte: Köln Hbf,Köln Süd", "Züge: Züge lassen sich gerade nicht suchen."]);
});

it("bricht überholte Anfragen ab und nimmt ihre Antworten nicht mehr", async () => {
  const { suche, stand } = baue();
  suche("kö");
  await vi.advanceTimersByTimeAsync(RUHE);
  suche("kob");
  expect(offen["bahnhof kö"].signal.aborted).toBe(true);
  await vi.advanceTimersByTimeAsync(RUHE);
  expect(stand.meldungen).toBe(0);
  offen["bahnhof kob"].gib(200, { werte: [] });
  offen["zugnummer kob"].gib(200, { werte: [] });
  await vi.advanceTimersByTimeAsync(0);
  expect(stand.gruppen).toEqual([]);
  expect(stand.hinweis).toContain("Nichts gefunden zu „kob“");
});

it("nennt den Grund einmal, wenn gar nichts lädt", async () => {
  const { suche, stand } = baue();
  suche("köln");
  await vi.advanceTimersByTimeAsync(RUHE);
  for (const k of ["bahnhof köln", "zugnummer köln"]) offen[k].gib(503, { fehler: "Gerade fragen sehr viele." });
  await vi.advanceTimersByTimeAsync(0);
  expect(stand).toMatchObject({ gruppen: [], hinweis: "Gerade fragen sehr viele." });
});

it("sucht Halte ohne Umlaute getippt auch mit Umlauten, jeden Treffer einmal", async () => {
  const { suche, kurz } = baue();
  suche("koeln");
  await vi.advanceTimersByTimeAsync(RUHE);
  expect(Object.keys(offen).sort()).toEqual(["bahnhof koeln", "bahnhof köln", "zugnummer koeln"]);
  offen["bahnhof koeln"].gib(200, { werte: [{ wert: "Köln Koelnmesse" }, { wert: "Köln Hbf" }] });
  offen["bahnhof köln"].gib(200, { werte: [{ wert: "Köln Hbf" }] });
  await vi.advanceTimersByTimeAsync(0);
  expect(kurz()).toEqual(["Halte: Köln Hbf,Köln Koelnmesse"]);
});
