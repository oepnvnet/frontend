import { describe, expect, it } from "vitest";
import { abfahrten, dauer, schritte, stufeMehr, tagKurz, tagNachUhr, zeitleiste } from "./abfahrten.js";
import { KOELN, SONNTAG } from "./beispiel.js";

const zeile = (zeilen, ab) => zeilen.find((z) => z.ab === ab);

describe("abfahrten", () => {
  const zeilen = abfahrten(KOELN);

  it("fasst je Zug zusammen, auch wenn eine Abfahrtszeit an verschiedenen Tagen verschiedene Züge nimmt", () => {
    expect(zeilen.map((z) => z.schluessel)).toEqual(["06:01 S19", "06:03 RE8", "06:07 S11", "06:15 RB24", "06:32 RE5", "06:53 IC 55"]);
    expect(zeile(zeilen, "06:01")).toMatchObject({ n: 5, puenktlich: 5 });
    expect(zeile(zeilen, "06:03").tage.map((t) => t.tag)).toEqual(["2026-12-14", "2026-12-15", "2026-12-16"]);
  });

  it("zählt Tage mit einem Fahrzeug ohne Echtzeit weder als pünktlich noch als nicht angekommen", () => {
    const f = (tag, rest) => ({ tag, zug_ab: "08:11", linie: "RB5", soll_min: 35, ...rest });
    const z = abfahrten({ abfahrten: [{ ab: "08:00", fahrten: [
      f("2026-12-14", { ist_min: 36 }), f("2026-12-15", { ist_min: null, ohne_echtzeit: true }), f("2026-12-16", { ist_min: null }),
    ] }, { ab: "09:00", fahrten: [{ tag: "2026-12-14", zug_ab: "09:05", linie: "Bus 1", soll_min: 50, ist_min: null, ohne_echtzeit: true }] }] });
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
    expect(abfahrten(d)[0]).toMatchObject({ n: 3, puenktlich: 2 });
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
    expect(abfahrten(bus)).toEqual([expect.objectContaining({ ab: "07:20", n: 1, plan: 30, meist: 31, puenktlich: 1 })]);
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
    const [z] = abfahrten(d);
    expect(z).toMatchObject({ ab: "00:05", n: 2, nie: 1, puenktlich: 1, plan: 20, meist: 24, laengste: 24 });
    expect(z.tage[0]).toMatchObject({ ist: null, mehr: null, grund: "Ein Anschluss wurde verpasst." });
    expect(abfahrten({ abfahrten: [{ ab: "03:00", fahrten: [{ tag: "2026-12-16", soll_min: null, ist_min: null }] }] })).toEqual([]);
    expect(abfahrten(undefined)).toEqual([]);
  });
});


describe("Kleinigkeiten", () => {
  it("benennt Tage und Verspätungen", () => {
    expect(tagKurz("2026-12-14")).toBe("Mo 14.12.");
    expect([72, 119, 120, 150, 300].map(dauer)).toEqual(["72 min", "119 min", "2 h", "2 h 30", "5 h"]);
    expect([2, 5, 6, 15, 16, null].map(stufeMehr)).toEqual(["gut", "gut", "zaeh", "zaeh", "schlecht", "schlecht"]);
  });
});

// Wie der Server die Abschnitte nennen soll (Vertrag in oepnvnet/agents, „server needs for the frontend“)
const abschnitt = (linie, von, nach, soll_ab, soll_an, ist_an, mehr = {}) => ({ linie, von, nach, soll_ab, soll_an, ist_ab: soll_ab, ist_an, ausfall: false, ...mehr });
function fahrt(tag, { spaet = 0, riss = false } = {}) {
  return {
    tag, zug_ab: "06:51", linie: "RB79", soll_min: 70, ist_min: riss ? 100 : 70 + spaet, umstiege: 1, gerissen: riss, riss: riss ? "Hildesheim Hbf" : undefined,
    abschnitte: [
      abschnitt("RB79", "Bad Salzdetfurth Ortberg", "Hildesheim Hbf", "06:51", "07:20", `07:${String(20 + spaet).padStart(2, "0")}`),
      abschnitt("S4", "Hildesheim Hbf", "Hannover Hbf", "07:26", "08:01", "08:01"),
    ],
  };
}

describe("schritte", () => {
  const antwort = { abfahrten: [{ ab: "06:45", fahrten: [fahrt("2026-12-14"), fahrt("2026-12-15", { spaet: 8, riss: true }), fahrt("2026-12-16", { spaet: 7 })] }] };

  it("nennt eine Verbindung mit Umstieg nach der Kette ihrer Linien", () => {
    expect(abfahrten(antwort)[0].linie).toBe("RB79 → S4");
    expect(abfahrten(KOELN).every((z) => !z.linie.includes("→"))).toBe(true); // ohne Abschnitte wie bisher
  });

  it("sagt je Abschnitt und Umstieg, wie oft er hakte", () => {
    expect(schritte(abfahrten(antwort)[0])).toEqual([
      { art: "fahrt", linie: "RB79", von: "Bad Salzdetfurth Ortberg", nach: "Hildesheim Hbf", n: 3, spaet: 2 },
      { art: "umstieg", bei: "Hildesheim Hbf", plan: 6, n: 3, riss: 1 },
      { art: "fahrt", linie: "S4", von: "Hildesheim Hbf", nach: "Hannover Hbf", n: 3, spaet: 0 },
    ]);
    expect(schritte(abfahrten(KOELN)[0])).toEqual([]);
  });
});

describe("nach der Uhr", () => {
  const f = (tag, ab, ankunftIst, rest = {}) => ({
    tag, zug_ab: ab, linie: "RB79", soll_min: 35, ist_min: ankunftIst, umstiege: 1, gerissen: false, ...rest,
    abschnitte: [
      { linie: "RB79", von: "Ortberg", nach: "Hildesheim Hbf", soll_ab: ab, soll_an: "07:45", ist_ab: ab, ist_an: rest.istAn ?? "07:46", ausfall: false },
      { linie: "S4", von: "Hildesheim Hbf", nach: "Ziel", soll_ab: "07:50", soll_an: "08:05", ist_ab: "07:50", ist_an: "08:05", ausfall: false },
    ],
  });
  const antwort = { abfahrten: [
    { ab: "06:45", fahrten: [{ tag: "2026-12-14", zug_ab: "06:51", linie: "RB79", soll_min: 39, ist_min: 39 }] },
    { ab: "07:15", fahrten: [
      f("2026-12-14", "07:27", 50), f("2026-12-15", "07:27", 50),
      f("2026-12-16", "07:27", 80, { gerissen: true, riss: "Hildesheim Hbf", istAn: "07:58" }),
    ] },
  ] };
  const zeilen = abfahrten(antwort);
  const zl = zeitleiste(zeilen, zeilen[1].schluessel, "Werktagen");

  it("legt jede Abfahrt an ihre Uhrzeit, die spätere beginnt weiter rechts", () => {
    expect(zl.map((z) => z.teile[0].ab)).toEqual([6 * 60 + 51, 7 * 60 + 27]);
    expect(zl[0].teile).toEqual([{ ab: 411, an: 411 + 39 - 6 }]);
    expect(zl[1].beste).toBe(true);
  });

  it("zeichnet die Abschnitte mit dem Umstieg und markiert den verpassten Anschluss mit seiner Zahl", () => {
    const z = zl[1];
    expect(z.teile.map((t) => [t.ab, t.an])).toEqual([[447, 465], [470, 447 + z.teile.at(-1).an - 447]]);
    expect(z.teile[0]).toMatchObject({ meist: 466, spaet: 478 });
    expect(z.verpasst).toEqual([0]);
    expect(z.hinweis).toBe("Anschluss in Hildesheim Hbf an einem von 3 Werktagen verpasst");
    expect(z.titel).toContain("Anschluss in Hildesheim Hbf an einem von 3 Werktagen verpasst");
    expect(zl[0].verpasst).toEqual([]);
  });

  it("legt einen Tag an seine Abfahrt", () => {
    expect(tagNachUhr({ ab: "00:10", plan: 30, ist: 41 }, 23 * 60 + 50)).toEqual({ ab: 1450, plan: 1480, ist: 1491 });
    expect(tagNachUhr({ ab: "07:27", plan: 35, ist: null }, 447).ist).toBeNull();
  });
});
