import { describe, expect, it } from "vitest";
import { abfahrten, tagKurz, uhr } from "./abfahrten.ts";
import { KOELN, SONNTAG } from "./beispiel.ts";
import { teilweise } from "../../lib/testhilfe.ts";
import type { Reiseabschnitt, Reisefahrt } from "../../lib/antworten.ts";
import type { Abfahrt } from "./abfahrten.ts";

const zeile = (zeilen: Abfahrt[], ab: string) => zeilen.find((z) => z.ab === ab)!;

describe("abfahrten", () => {
  const zeilen = abfahrten(KOELN);

  it("fasst je Zug zusammen, auch wenn eine Abfahrtszeit an verschiedenen Tagen verschiedene Züge nimmt", () => {
    expect(zeilen.map((z) => z.schluessel)).toEqual(["06:01 S19", "06:03 RE8", "06:07 S11", "06:15 RB24", "06:32 RE5", "06:53 IC 55"]);
    expect(zeile(zeilen, "06:01")).toMatchObject({ n: 5, puenktlich: 5 });
    expect(zeile(zeilen, "06:03").tage.map((t) => t.tag)).toEqual(["2026-12-14", "2026-12-15", "2026-12-16"]);
  });

  it("zählt Tage mit einem Fahrzeug ohne Echtzeit weder als pünktlich noch als nicht angekommen", () => {
    const f = (tag: string, rest: Partial<Reisefahrt>): Reisefahrt => ({ tag, ist_min: null, umstiege: 0, gerissen: false, zug_ab: "08:11", linie: "RB5", soll_min: 35, ...rest });
    const z = abfahrten({ abfahrten: [{ ab: "08:00", fahrten: [
      f("2026-12-14", { ist_min: 36 }), f("2026-12-15", { ist_min: null, ohne_echtzeit: true }), f("2026-12-16", { ist_min: null }),
    ] }, { ab: "09:00", fahrten: [{ tag: "2026-12-14", zug_ab: "09:05", linie: "Bus 1", soll_min: 50, ist_min: null, umstiege: 0, gerissen: false, ohne_echtzeit: true }] }] });
    expect(z).toHaveLength(1);
    expect(z[0]).toMatchObject({ n: 2, puenktlich: 1, nie: 1, unbekannt: 1, anteil: 0.5 });
    expect(z[0].tage[1]).toMatchObject({ tag: "2026-12-15", unbekannt: true });
  });

  it("misst die Fahrzeit ab der Abfahrt des Zuges", () => {
    // Abfahrtszeit 06:00, laut Plan 102 Minuten bis Koblenz; die S19 fährt 06:01
    expect(zeile(zeilen, "06:01").plan).toBe(101);
    expect(zeile(zeilen, "06:53")).toMatchObject({ plan: 55, meist: 65, laengste: 86 });
  });

  it("zählt pünktlich bis fünf Minuten später und merkt sich, warum der Plan riss", () => {
    const re8 = zeile(zeilen, "06:03");
    expect(re8).toMatchObject({ n: 3, puenktlich: 0, anteil: 0, plan: 97, meist: 121, laengste: 165, nie: 0 });
    expect(re8.tage[1]).toMatchObject({ mehr: 68, grund: "RE8 hält nicht in Koblenz Hauptbahnhof, Ausstieg in Bad Honnef Bf (alt)." });
    expect(zeile(zeilen, "06:32")).toMatchObject({ n: 13, puenktlich: 13, anteil: 1 });
    expect(zeile(zeilen, "06:53")).toMatchObject({ n: 13, puenktlich: 3 });
  });

  it("zählt genau fünf Minuten später noch als pünktlich, sechs nicht", () => {
    const d = { abfahrten: [{ ab: "08:00", fahrten: [3, 5, 6].map((mehr, i) => ({ tag: `2026-12-1${i}`, zug_ab: "08:04", linie: "S 1", soll_min: 20, ist_min: 20 + mehr, gerissen: false })) }] };
    expect(abfahrten(teilweise(d))[0]).toMatchObject({ n: 3, puenktlich: 2 });
  });

  it("hält einen Zug zusammen, dessen Plan sich um eine Minute verschiebt", () => {
    const ice = abfahrten(SONNTAG).filter((z) => z.linie === "ICE 91");
    expect(ice).toHaveLength(1);
    expect(ice[0]).toMatchObject({ ab: "09:53", n: 3, plan: 55 });
  });

  it("nimmt je Tag die Abfahrtszeit mit der kürzesten Wartezeit, wenn zwei zum selben Zug führen", () => {
    const bus = {
      abfahrten: [
        { ab: "07:00", fahrten: [{ tag: "2026-12-16", zug_ab: "07:20", linie: "Bus 8", soll_min: 50, ist_min: 70, gerissen: false }] },
        { ab: "07:15", fahrten: [{ tag: "2026-12-16", zug_ab: "07:20", linie: "Bus 8", soll_min: 35, ist_min: 36, gerissen: false }] },
      ],
    };
    expect(abfahrten(teilweise(bus))).toEqual([expect.objectContaining({ ab: "07:20", n: 1, plan: 30, meist: 31, puenktlich: 1 })]);
  });

  it("zählt Tage ohne Ankunft und übergeht Abfahrtszeiten ohne Verbindung", () => {
    const d = {
      abfahrten: [
        { ab: "23:45", fahrten: [
          { tag: "2026-12-15", zug_ab: "00:05", linie: "RE1", soll_min: 40, ist_min: null, gerissen: true, grund: "" },
          { tag: "2026-12-16", zug_ab: "00:05", linie: "RE1", soll_min: 40, ist_min: 44, gerissen: false },
          { tag: "2026-12-14", soll_min: null, ist_min: null, gerissen: false },
        ] },
      ],
    };
    const [z] = abfahrten(teilweise(d));
    expect(z).toMatchObject({ ab: "00:05", n: 2, nie: 1, puenktlich: 1, plan: 20, meist: 24, laengste: 24 });
    expect(z.tage[0]).toMatchObject({ ist: null, mehr: null, verpasst: false });
    expect(abfahrten({ abfahrten: [{ ab: "03:00", fahrten: [teilweise({ tag: "2026-12-16", soll_min: null, ist_min: null })] }] })).toEqual([]);
    expect(abfahrten(undefined)).toEqual([]);
  });
});


describe("Kleinigkeiten", () => {
  it("benennt Tage und Verspätungen", () => {
    expect(tagKurz("2026-12-14")).toBe("Mo 14.12.");
    expect([0, 467, 1450].map(uhr)).toEqual(["00:00", "07:47", "00:10"]);
  });
});

// Wie der Server die Abschnitte nennen soll (Vertrag in oepnvnet/agents, „server needs for the frontend“)
const abschnitt = (linie: string, von: string, nach: string, soll_ab: string, soll_an: string, ist_an: string, mehr: Partial<Reiseabschnitt> = {}): Reiseabschnitt => ({ linie, von, nach, soll_ab, soll_an, ist_ab: soll_ab, ist_an, ausfall: false, ...mehr });
function fahrt(tag: string, { spaet = 0, riss = false } = {}) {
  return {
    tag, zug_ab: "06:51", linie: "RB79", soll_min: 70, ist_min: riss ? 100 : 70 + spaet, umstiege: 1, gerissen: riss, riss: riss ? "Hildesheim Hbf" : undefined,
    abschnitte: [
      abschnitt("RB79", "Bad Salzdetfurth Ortberg", "Hildesheim Hbf", "06:51", "07:20", `07:${String(20 + spaet).padStart(2, "0")}`),
      abschnitt("S4", "Hildesheim Hbf", "Hannover Hbf", "07:26", "08:01", "08:01"),
    ],
  };
}

describe("Umstiege", () => {
  const antwort = { abfahrten: [{ ab: "06:45", fahrten: [fahrt("2026-12-14"), fahrt("2026-12-15", { spaet: 8, riss: true }), fahrt("2026-12-16", { spaet: 7 })] }] };

  it("nennt eine Verbindung mit Umstieg nach der Kette ihrer Linien und kennt ihren Umstieg", () => {
    const [z] = abfahrten(antwort);
    expect(z.linie).toBe("RB79 → S4");
    expect(z.umstiege).toEqual(["Hildesheim Hbf"]);
    expect(abfahrten(KOELN).every((z) => !z.linie.includes("→") && !z.umstiege.length)).toBe(true); // ohne Abschnitte wie bisher
  });

  it("zählt einen Riss am Umstieg als verpassten Anschluss, einen am Einstieg nicht", () => {
    const [z] = abfahrten(antwort);
    expect(z.verpasst).toBe(1);
    expect(z.tage.map((t) => t.verpasst)).toEqual([false, true, false]);
    // Fuhr der erste Zug zu früh ab, riss der Plan am Einstieg: kein Anschluss verpasst
    const frueh = { abfahrten: [{ ab: "06:45", fahrten: [{ ...fahrt("2026-12-14"), gerissen: true, riss: "Bad Salzdetfurth Ortberg" }] }] };
    expect(abfahrten(frueh)[0]).toMatchObject({ verpasst: 0 });
  });

  it("zählt den Ausfall eines Zuges als Ausfall, nicht als verpassten Anschluss, und nennt den Zug", () => {
    // Frankfurt nach Mainz am 17.12.: die RB75 fiel aus, der ICE 712 hielt nicht in Mainz
    const ab = (rest: Partial<Reiseabschnitt>) => ({ ...abschnitt("S9", "Frankfurt (Main) Hauptbahnhof tief", "Mainz-Bischofsheim Bahnhof", "07:02", "07:32", "07:56"), ...rest });
    const tag = (rest: Partial<Reisefahrt>): Reisefahrt => ({ tag: "2026-12-17", zug_ab: "07:02", linie: "S9", soll_min: 44, ist_min: 67, umstiege: 1, gerissen: true, ...rest });
    const rb = ab({ linie: "RB75", von: "Mainz-Bischofsheim Bahnhof", nach: "Mainz, Hauptbahnhof", ausfall: true, ist_ab: null, ist_an: null });
    const s9 = tag({ riss: "Mainz-Bischofsheim Bahnhof", abschnitte: [ab({}), rb] });
    expect(abfahrten({ abfahrten: [{ ab: "07:00", fahrten: [s9] }] })[0]).toMatchObject({ ausfall: 1, verpasst: 0, tage: [{ ausfall: "RB75" }] });
    const ice = tag({ zug_ab: "06:01", linie: "ICE 45", zug: "ICE 712", umstiege: 0, riss: "Mainz, Hauptbahnhof", abschnitte: [ab({ linie: "ICE 45", zug: "ICE 712", nach: "Mainz, Hauptbahnhof", ausfall: true })] });
    expect(abfahrten({ abfahrten: [{ ab: "06:00", fahrten: [ice] }] })[0]).toMatchObject({ name: "ICE 712", ausfall: 1, tage: [{ ausfall: "ICE 712" }] });
    // Der Plan riss schon vorher: der spätere Ausfall ist nicht der Grund
    const vorher = tag({ riss: "Frankfurt (Main) Hauptbahnhof tief", abschnitte: [ab({}), rb] });
    expect(abfahrten({ abfahrten: [{ ab: "07:00", fahrten: [vorher] }] })[0]).toMatchObject({ ausfall: 0 });
  });
});
