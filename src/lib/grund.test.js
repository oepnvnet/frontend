import { afterEach, describe, expect, it, vi } from "vitest";
import { csv, hole, holeEinmal } from "./daten.js";
import { geh, lies, pfad, setze, weg } from "./weg.svelte.js";
import { gewaehlterTag, gross, tag, tagImSatz, vonZehn, zahl } from "./zeit.js";

const antwort = (status, text) => ({ ok: status >= 200 && status < 300, status, text: async () => text });

describe("hole", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("liest JSON mit GET und schickt eine Frage mit POST", async () => {
    const f = vi.fn(async () => antwort(200, '{"a":1}'));
    vi.stubGlobal("fetch", f);
    expect(await hole("/start/zahlen")).toEqual({ a: 1 });
    expect(f.mock.calls[0][1].method).toBeUndefined();
    await hole("/erkunden/abfrage", { von: "2026-12-16" });
    expect(f.mock.calls[1][1]).toMatchObject({ method: "POST", body: '{"von":"2026-12-16"}' });
  });

  it("gibt CSV als Text zurück", async () => {
    vi.stubGlobal("fetch", async () => antwort(200, "gattung,halte\nRE,12\n"));
    expect(csv(await hole("/erkunden/pivot", {}))).toEqual([{ gattung: "RE", halte: "12" }]);
  });

  it("nimmt den Satz des Servers als Fehler", async () => {
    vi.stubGlobal("fetch", async () => antwort(400, '{"fehler":"Der Tag liegt vor der Aufzeichnung.","art":"eingabe"}'));
    await expect(hole("/x")).rejects.toMatchObject({ message: "Der Tag liegt vor der Aufzeichnung.", status: 400, nochmal: false });
  });

  it("sagt bei 503 ohne Satz, dass ein zweiter Versuch hilft", async () => {
    vi.stubGlobal("fetch", async () => antwort(503, "<html>"));
    await expect(hole("/x")).rejects.toMatchObject({ status: 503, nochmal: true });
  });

  it("meldet einen nicht erreichbaren Server und reicht einen Abbruch durch", async () => {
    vi.stubGlobal("fetch", async () => { throw new TypeError("failed"); });
    await expect(hole("/x")).rejects.toThrow("nicht erreichbar");
    vi.stubGlobal("fetch", async () => { throw Object.assign(new Error("weg"), { name: "AbortError" }); });
    await expect(hole("/x")).rejects.toMatchObject({ name: "AbortError" });
  });

  it("holeEinmal fragt dieselbe Frage nur einmal, nach einem Fehler aber erneut", async () => {
    const f = vi.fn(async () => antwort(200, "{}"));
    vi.stubGlobal("fetch", f);
    await holeEinmal("/einmal", { a: 1 });
    await holeEinmal("/einmal", { a: 1 });
    await holeEinmal("/einmal", { a: 2 });
    expect(f).toHaveBeenCalledTimes(2);

    const g = vi.fn(async () => antwort(500, "{}"));
    vi.stubGlobal("fetch", g);
    await expect(holeEinmal("/kaputt")).rejects.toThrow();
    await expect(holeEinmal("/kaputt")).rejects.toThrow();
    expect(g).toHaveBeenCalledTimes(2);
  });
});

describe("weg", () => {
  it("liest die Seiten aus der Adresse", () => {
    expect(lies("/")).toEqual({ seite: "ueberblick", teile: [], frage: {} });
    expect(lies("/ort/K%C3%B6ln%20Hbf?tag=2026-12-16")).toEqual({ seite: "ort", teile: ["Köln Hbf"], frage: { tag: "2026-12-16" } });
    expect(lies("/verbindung?von=A&nach=B").frage).toEqual({ von: "A", nach: "B" });
    expect(lies("/zahlen").seite).toBe("zahlen");
  });

  it("kennt keine anderen Adressen", () => {
    for (const a of ["/ort", "/ort/a/b", "/zahlen/x", "/teilen/abc", "/karte"]) expect(lies(a).seite).toBe("fehlt");
  });

  it("baut Adressen, die es wieder liest", () => {
    expect(pfad("ueberblick")).toBe("/");
    expect(pfad("ort", "Köln Hbf", { tag: "2026-12-16", leer: "" })).toBe("/ort/K%C3%B6ln%20Hbf?tag=2026-12-16");
    expect(lies(pfad("ort", "Frankfurt (Main) Hbf/Süd")).teile).toEqual(["Frankfurt (Main) Hbf/Süd"]);
  });

  it("wechselt die Seite und setzt einzelne Werte", () => {
    vi.stubGlobal("scrollTo", () => {});
    geh("/ort/Bonn%20Hbf?tag=2026-12-01");
    expect(weg.seite).toBe("ort");
    expect(location.pathname).toBe("/ort/Bonn%20Hbf");
    setze({ tag: "", stunde: "17" });
    expect(weg.frage).toEqual({ stunde: "17" });
    expect(location.search).toBe("?stunde=17");
    expect(weg.teile).toEqual(["Bonn Hbf"]);
    vi.unstubAllGlobals();
  });
});

describe("zeit", () => {
  const nachts = new Date("2026-12-16T23:30:00Z"); // in Deutschland schon der 17.

  it("rechnet den Tag in deutscher Ortszeit", () => {
    expect(tag(0, nachts)).toBe("2026-12-17");
    expect(tag(-1, nachts)).toBe("2026-12-16");
    expect(tag(-1, new Date("2026-03-01T12:00:00Z"))).toBe("2026-02-28");
  });

  it("nimmt den Tag aus der Adresse, sonst gestern", () => {
    expect(gewaehlterTag({ tag: "2026-12-01" }, nachts)).toBe("2026-12-01");
    expect(gewaehlterTag({}, nachts)).toBe("2026-12-16");
    expect(gewaehlterTag({ tag: "morgen" }, nachts)).toBe("2026-12-16");
    expect(gewaehlterTag({ tag: "2027-01-01" }, nachts)).toBe("2026-12-16");
  });

  it("nennt den Tag im Satz", () => {
    expect(tagImSatz("2026-12-17", nachts)).toBe("Heute");
    expect(tagImSatz("2026-12-16", nachts)).toBe("Gestern");
    expect(tagImSatz("2026-12-03", nachts)).toBe("Am 3. Dezember");
    expect(tagImSatz("2025-12-03", nachts)).toBe("Am 3. Dezember 2025");
  });

  it("schreibt Zahlen deutsch", () => {
    expect(zahl(1234.5, 1)).toBe("1.234,5");
    expect(zahl(null)).toBe("–");
    expect(gross(16234000)).toBe("16,2 Millionen");
    expect(gross(1242579876)).toBe("1,2 Milliarden");
    expect(gross(950)).toBe("950");
    expect(vonZehn(90.1)).toBe(9);
    expect(vonZehn(84.9)).toBe(8);
  });
});
