import { afterEach, describe, expect, it, vi } from "vitest";
import { anfang, holeReisezeiten, holeReisezeitenEinmal, schreite, tageStand } from "./rechnung.ts";
import type { Reisezeile } from "../../lib/antworten.ts";
import type { Holoptionen } from "../../lib/daten.ts";

// Zeilen aus einem echten Abschnitt von GET /reise/zeiten?fortschritt=1 (Köln Hbf nach Koblenz Hbf, werktags 6 bis 9 Uhr)
const START = '{"schritt":"Start Köln Hbf mit 12 Halten im Umkreis, Ziel Koblenz Hauptbahnhof mit 12","anteil":0,"tag_anteil":0,"fertig":0}';
const TAGE = '{"schritt":"13 Tage mit je 12 Abfahrtszeiten von 6 bis 9 Uhr","anteil":0,"tag_anteil":0,"fertig":0,"tage":["2026-12-14","2026-12-15","2026-12-16"],"abfahrten":12}';
const TAG = '{"schritt":"Abfahrten 06:00–08:45 Uhr gerechnet","tag":"2026-12-15","anteil":0.5,"tag_anteil":1,"fertig":12}';
const ERGEBNIS = { tage: ["2026-12-15"], abfahrten: [] };

const PARAM = { von: "Köln Hbf", nach: "Koblenz Hbf", tage: "werktag", von_h: "6", bis_h: "9" };

// Spielt Antworten nacheinander ab und merkt sich die gefragten Adressen
function server(...antworten: unknown[]) {
  const gefragt: URLSearchParams[] = [];
  const holen = async (adresse: string) => {
    gefragt.push(new URL(adresse, "http://x").searchParams);
    const a = antworten.shift();
    if (a instanceof Error) throw a;
    return a as string | Reisezeile;
  };
  return { holen, gefragt };
}
const keinePause = async () => {};
const netzfehler = () => Object.assign(new Error("oepnv.net ist gerade nicht erreichbar. Prüf deine Internetverbindung und lade die Seite neu."), { nochmal: true });

describe("holeReisezeiten", () => {
  it("fragt mit ab und auftrag weiter, bis das Ergebnis kommt, und meldet jeden Schritt", async () => {
    const s = server([START, TAGE, '{"auftrag":"7","weiter":2}'].join("\n") + "\n", [TAG, JSON.stringify({ ergebnis: ERGEBNIS })].join("\n"));
    const schritte: string[] = [];
    const d = await holeReisezeiten(PARAM, { holen: s.holen, melde: (x) => schritte.push(x.schritt), pause: keinePause });
    expect(d).toEqual(ERGEBNIS);
    expect(schritte).toHaveLength(3);
    expect(s.gefragt[0].get("fortschritt")).toBe("1");
    expect(s.gefragt[0].get("von")).toBe("Köln Hbf");
    expect(s.gefragt[0].has("auftrag")).toBe(false);
    expect([s.gefragt[1].get("ab"), s.gefragt[1].get("auftrag")]).toEqual(["2", "7"]);
  });

  it("liest auch einen Abschnitt aus einer einzigen Zeile", async () => {
    const s = server({ ergebnis: ERGEBNIS });
    expect(await holeReisezeiten(PARAM, { holen: s.holen, pause: keinePause })).toEqual(ERGEBNIS);
  });

  it("gibt den Satz des Servers weiter", async () => {
    const s = server(START + '\n{"fehler":"Start: Den Ort „Kölle“ gibt es nicht.","art":"eingabe"}\n');
    await expect(holeReisezeiten(PARAM, { holen: s.holen, pause: keinePause })).rejects.toMatchObject({ message: "Start: Den Ort „Kölle“ gibt es nicht.", nochmal: false });
  });

  it("versucht es nach einem Netzfehler erneut und gibt nach drei Versuchen auf", async () => {
    const gut = server(netzfehler(), netzfehler(), JSON.stringify({ ergebnis: ERGEBNIS }));
    expect(await holeReisezeiten(PARAM, { holen: gut.holen, pause: keinePause })).toEqual(ERGEBNIS);
    const schlecht = server(netzfehler(), netzfehler(), netzfehler(), netzfehler());
    await expect(holeReisezeiten(PARAM, { holen: schlecht.holen, pause: keinePause })).rejects.toThrow("nicht erreichbar");
    expect(schlecht.gefragt).toHaveLength(4);
  });

  it("versucht einen Eingabefehler nicht erneut", async () => {
    const s = server(Object.assign(new Error("Start und Ziel angeben."), { nochmal: false }), { ergebnis: ERGEBNIS });
    await expect(holeReisezeiten(PARAM, { holen: s.holen, pause: keinePause })).rejects.toThrow("Start und Ziel angeben.");
    expect(s.gefragt).toHaveLength(1);
  });

  it("sagt, wenn ein Abschnitt ohne Ergebnis und ohne Weiter endet oder kaputt ankommt", async () => {
    await expect(holeReisezeiten(PARAM, { holen: server(START).holen, pause: keinePause })).rejects.toThrow("Die Rechnung endete ohne Ergebnis.");
    await expect(holeReisezeiten(PARAM, { holen: server(START + '\n{"schritt":"Echtz').holen, pause: keinePause })).rejects.toThrow("nicht vollständig");
  });

  it("hört auf, wenn die Frage abgebrochen wird", async () => {
    const steuerung = new AbortController();
    const holen = (_adresse: string, _frage: undefined, { signal }: Holoptionen = {}) => new Promise<string>((_, nein) => signal!.addEventListener("abort", () => nein(new DOMException("weg", "AbortError"))));
    const lauf = holeReisezeiten(PARAM, { holen, signal: steuerung.signal });
    steuerung.abort();
    await expect(lauf).rejects.toMatchObject({ name: "AbortError" });
  });
});

describe("holeReisezeitenEinmal", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("fragt nach einem Abschnitt ohne neuen Schritt den Server wieder und danach gar nicht mehr", async () => {
    const leer = '{"auftrag":"7","weiter":2}\n';
    const antworten = [[START, TAGE, leer].join("\n"), leer, leer, JSON.stringify({ ergebnis: ERGEBNIS })];
    const fetch = vi.fn(async () => new Response(antworten.shift()));
    vi.stubGlobal("fetch", fetch);
    expect(await holeReisezeitenEinmal(PARAM)).toEqual(ERGEBNIS);
    expect(await holeReisezeitenEinmal(PARAM)).toEqual(ERGEBNIS);
    expect(fetch).toHaveBeenCalledTimes(4);
  });
});

describe("Fortschritt", () => {
  it("zählt die fertigen Tage und hält den Anteil", () => {
    let s = anfang();
    for (const z of [START, TAGE]) s = schreite(s, JSON.parse(z));
    expect(s.anteil).toBe(null);
    expect(tageStand(s)).toEqual({ fertig: 0, alle: 3 });
    s = schreite(s, JSON.parse(TAG));
    expect(s.anteil).toBe(0.5);
    expect(tageStand(s)).toEqual({ fertig: 1, alle: 3 });
    // Ein späterer Schritt mit kleinerem Anteil (ein anderer Tag meldet sich) setzt nicht zurück
    s = schreite(s, { schritt: "…", tag: "2026-12-14", anteil: 0.3, tag_anteil: 0.15 });
    expect(s.anteil).toBe(0.5);
    expect(s.tage["2026-12-14"]).toBe(0.15);
  });
});
