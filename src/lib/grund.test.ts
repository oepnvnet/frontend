// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { csv, hole, holeEinmal } from "./daten.ts";
import { ausAltemAnker, geh, lies, pfad, setze, weg } from "./weg.svelte.ts";
import { ausschnitt, fenster, gewaehlterTag, gross, tag, gegenPlan, tagImSatz, vonZehn, zahl, zehntel } from "./zeit.ts";
import { teilweise } from "./testhilfe.ts";

const antwort = (status: number, text: string) => ({ ok: status >= 200 && status < 300, status, text: async () => text });

describe("hole", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("liest JSON mit GET und schickt eine Frage mit POST", async () => {
    const f = vi.fn(async (_adresse: string, _init?: RequestInit) => antwort(200, '{"a":1}'));
    vi.stubGlobal("fetch", f);
    expect(await hole("/start/zahlen")).toEqual({ a: 1 });
    expect(f.mock.calls[0][1]!.method).toBeUndefined();
    await hole("/erkunden/abfrage", { von: "2026-12-16" });
    expect(f.mock.calls[1][1]).toMatchObject({ method: "POST", body: '{"von":"2026-12-16"}' });
  });

  it("gibt CSV als Text zurück", async () => {
    vi.stubGlobal("fetch", async () => antwort(200, "gattung,halte\nRE,12\n"));
    expect(csv(await hole("/erkunden/pivot", {}))).toEqual([{ gattung: "RE", halte: "12" }]);
  });

  it("nimmt den Satz des Servers als Fehler", async () => {
    vi.stubGlobal("fetch", async () => antwort(400, '{"fehler":"Der Tag liegt vor der Aufzeichnung.","art":"eingabe"}'));
    await expect(hole("/start/zahlen")).rejects.toMatchObject({ message: "Der Tag liegt vor der Aufzeichnung.", status: 400, nochmal: false });
  });

  it("sagt bei 503 ohne Satz, dass ein zweiter Versuch hilft", async () => {
    vi.stubGlobal("fetch", async () => antwort(503, "<html>"));
    await expect(hole("/start/zahlen")).rejects.toMatchObject({ status: 503, nochmal: true });
  });

  it("meldet einen nicht erreichbaren Server und reicht einen Abbruch durch", async () => {
    vi.stubGlobal("fetch", async () => { throw new TypeError("failed"); });
    await expect(hole("/start/zahlen")).rejects.toThrow("nicht erreichbar");
    vi.stubGlobal("fetch", async () => { throw Object.assign(new Error("weg"), { name: "AbortError" }); });
    await expect(hole("/start/zahlen")).rejects.toMatchObject({ name: "AbortError" });
  });

  it("holeEinmal fragt dieselbe Frage nur einmal, nach einem Fehler aber erneut", async () => {
    const f = vi.fn(async () => antwort(200, "{}"));
    vi.stubGlobal("fetch", f);
    await holeEinmal("/muster/puffer", { a: 1 });
    await holeEinmal("/muster/puffer", { a: 1 });
    await holeEinmal("/muster/puffer", { a: 2 });
    expect(f).toHaveBeenCalledTimes(2);

    const g = vi.fn(async () => antwort(500, "{}"));
    vi.stubGlobal("fetch", g);
    await expect(holeEinmal("/muster/ursachen")).rejects.toThrow();
    await expect(holeEinmal("/muster/ursachen")).rejects.toThrow();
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

  it("liest Lage, Erkunden und Abfrage, wiederholte Parameter als Liste", () => {
    expect(lies("/lage?zeit=08:00").seite).toBe("lage");
    expect(lies("/erkunden?gattung=ICE&gattung=IC&bahnhof=D%C3%BCren%2C+Bf").frage).toEqual({ gattung: ["ICE", "IC"], bahnhof: "Düren, Bf" });
    expect(lies("/abfrage?je=linie,stunde").frage).toEqual({ je: "linie,stunde" });
  });

  it("bringt eine Ansicht über die Adresse unverändert zurück", () => {
    const ansicht = { von: "2026-12-01", bis: "2026-12-16", kennzahl: "mittel", toleranz: "3", je: "linie,stunde",
      gattung: ["ICE", "IC"], bahnhof: "Düren, Bf", nicht_bundesland: "Bayern" };
    const a = pfad("abfrage", ansicht);
    expect(a).toBe("/abfrage?von=2026-12-01&bis=2026-12-16&kennzahl=mittel&toleranz=3&je=linie%2Cstunde&bahnhof=D%C3%BCren%2C+Bf&gattung=ICE&gattung=IC&nicht_bundesland=Bayern");
    expect(lies(a)).toEqual({ seite: "abfrage", teile: [], frage: ansicht });
    // Dieselbe Ansicht hat immer dieselbe Adresse, gleich in welcher Reihenfolge die Werte gesetzt wurden
    const umgekehrt = Object.fromEntries(Object.entries(ansicht).reverse());
    expect(pfad("abfrage", umgekehrt)).toBe(a);
  });

  it("lässt Vorgaben und leere Werte aus der Adresse", () => {
    expect(pfad("erkunden", { kennzahl: "puenktlichkeit", toleranz: "5", gattung: [] })).toBe("/erkunden");
    expect(pfad("verbindung", { von: "Kassel Hbf", nach: "Göttingen", tage: "werktag", ab: "6", bis: "9" })).toBe("/verbindung?von=Kassel+Hbf&nach=G%C3%B6ttingen");
    expect(pfad("lage", { verkehr: "zug,sbahn", wissen: "ist", zeit: "" })).toBe("/lage");
    expect(pfad("ueberblick", { tag: "" })).toBe("/");
  });

  it("übersetzt Verweise der früheren Oberfläche", () => {
    const jetzt = new Date("2026-12-17T10:00:00Z");
    const beispiel = '#{"s"%3A"ueberblick"%2C"v"%3A"2026-12-16"%2C"b"%3A"2026-12-16"%2C"f"%3A[]%2C"t"%3A5%2C"k"%3A"puenktlichkeit"%2C"m"%3A{}}';
    expect(ausAltemAnker(beispiel, "", jetzt)).toBe("/?tag=2026-12-16");
    expect(ausAltemAnker(decodeURIComponent(beispiel), "", jetzt)).toBe("/?tag=2026-12-16");
    // heute ist die Vorgabe und steht nicht in der Adresse
    expect(ausAltemAnker('#{"s":"ueberblick","v":"2026-12-17","b":"2026-12-17","f":[]}', "", jetzt)).toBe("/");
    expect(ausAltemAnker('#{"s":"ueberblick","v":"2026-12-16","b":"2026-12-16","f":[{"dimension":"bahnhof","operator":"ist","werte":["Kassel Hbf"]}]}', "", jetzt))
      .toBe("/ort/Kassel%20Hbf?tag=2026-12-16");
    expect(ausAltemAnker('#{"x":1,"s":"erkunden","v":"2026-12-01","b":"2026-12-07","t":3,"k":"mittel","f":[{"dimension":"gattung","operator":"ist_nicht","werte":["Bus"]}]}', "", jetzt))
      .toBe("/erkunden?von=2026-12-01&bis=2026-12-07&kennzahl=mittel&toleranz=3&nicht_gattung=Bus");
    expect(ausAltemAnker('#{"s":"abfrage","v":"2026-12-16","b":"2026-12-16","t":5,"k":"puenktlichkeit","f":[],"m":{"frage":{"dimensionen":["linie"]},"fragen":1}}', "", jetzt))
      .toBe("/abfrage?von=2026-12-16&bis=2026-12-16&je=linie");
    expect(ausAltemAnker('#{"s":"lage","v":"2026-12-16","b":"2026-12-16","m":{"zeit":"2026-12-16T08:30"}}', "", jetzt)).toBe("/lage?tag=2026-12-16&zeit=08%3A30");
    expect(ausAltemAnker('#{"s":"reise","m":{"reise":{"von":"Kassel Hbf","nach":"Göttingen","von_h":6,"bis_h":9,"tage":"werktag"}}}', "", jetzt))
      .toBe("/verbindung?von=Kassel+Hbf&nach=G%C3%B6ttingen");
    expect(ausAltemAnker("{}", "?sicht=zahlen", jetzt)).toBe("/zahlen");
  });

  it("führt einen unlesbaren alten Verweis ohne Fehler auf den Überblick", () => {
    expect(ausAltemAnker("#{kaputt", "")).toBe("/");
    expect(ausAltemAnker("#%7B%22s%22", "")).toBe("/");
    expect(ausAltemAnker('#{"s":"<script>","f":"x"}', "")).toBe("/");
    expect(ausAltemAnker("#abschnitt", "")).toBeNull();
    expect(ausAltemAnker("", "")).toBeNull();
  });

  it("kennt keine anderen Adressen", () => {
    for (const a of ["/ort", "/ort/a/b", "/zahlen/x", "/teilen/abc", "/karte/x"]) expect(lies(a).seite).toBe("fehlt");
    expect(lies("/karte").seite).toBe("karte"); // vorgemerkt für die Karte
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

  it("nimmt den Tag aus der Adresse, sonst heute", () => {
    expect(gewaehlterTag({ tag: "2026-12-01" }, nachts)).toBe("2026-12-01");
    expect(gewaehlterTag({}, nachts)).toBe("2026-12-17");
    expect(gewaehlterTag({ tag: "morgen" }, nachts)).toBe("2026-12-17");
    expect(gewaehlterTag({ tag: "2027-01-01" }, nachts)).toBe("2026-12-17");
  });

  it("zeigt für Heute die letzten 24 Stunden, sobald der Server sie kennt", async () => {
    const kennt = async () => ({ stunden_max: 48 });
    expect(await fenster({}, teilweise(kennt))).toBe(true);
    expect(await fenster({}, async () => teilweise({}))).toBe(false);
    expect(await fenster({}, async () => { throw new Error("weg"); })).toBe(false);
    expect(await fenster({ tag: "2026-12-16" }, teilweise(kennt))).toBe(false);
    expect(ausschnitt("2026-12-17", true, nachts)).toEqual({ von: "2026-12-16", bis: "2026-12-17", stunden: 24 });
    expect(ausschnitt("2026-12-15", false, nachts)).toEqual({ von: "2026-12-15", bis: "2026-12-15" });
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

  it("sagt nur dann „allen“, wenn keiner zu spät war", () => {
    expect([100, 97, 90.1, 3].map((a) => zehntel(a))).toEqual(["allen", "fast allen", "9 von 10", "weniger als 1 von 10"]);
    expect(zehntel(96, { nominativ: true })).toBe("fast alle");
  });

  it("nennt eine negative Verspätung früher", () => {
    expect([2.34, -0.5, 0.01].map((m) => gegenPlan(m).join(" "))).toEqual(["2,3 Minuten später als geplant", "0,5 Minuten früher als geplant", "pünktlich an"]);
  });
});
