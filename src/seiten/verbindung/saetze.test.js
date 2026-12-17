import { describe, expect, it } from "vitest";
import { abfahrten } from "./abfahrten.js";
import { KOELN, SONNTAG } from "./beispiel.js";
import { antwortSatz, grundlage, puenktlichSatz } from "./saetze.js";

const F = { vonH: 6, bisH: 9 };
const text = (s) => s.teile.map(([t]) => t).join("");

// Eine Abfahrtszeit über n Tage: ist_min je Tag, soll_min fest
const tage = (n) => Array.from({ length: n }, (_, i) => `2026-12-${String(i + 1).padStart(2, "0")}`);
const abfahrt = (ab, zug, linie, soll, ist) => ({ ab, fahrten: ist.map((m, i) => ({ tag: tage(ist.length)[i], zug_ab: zug, linie, soll_min: soll, ist_min: m, gerissen: false })) });

describe("antwortSatz", () => {
  it("nennt die verlässlichste Abfahrt, bei Gleichstand die schnellere", () => {
    const s = antwortSatz(abfahrten(KOELN), KOELN, F);
    expect(s.art).toBe("beste");
    expect(s.beste).toBe("06:32 RE5");
    expect(text(s)).toBe("Am verlässlichsten fährst du um 06:32 los. An allen 13 Werktagen bist du pünktlich in Koblenz Hauptbahnhof.");
    expect(s.teile[1]).toEqual(["06:32", "gut"]);
  });

  it("übergeht Züge, die an weniger als der Hälfte der Tage fuhren", () => {
    // Ohne RB24 und RE5: die S19 war an allen ihren 5 Tagen pünktlich, fuhr aber nur an 5 von 13
    const nurSelten = { ...KOELN, abfahrten: KOELN.abfahrten.filter((a) => !["06:15", "06:30"].includes(a.ab)) };
    const s = antwortSatz(abfahrten(nurSelten), nurSelten, F);
    expect(s.beste).toBe("06:53 IC 55");
    expect(text(s)).toContain("An 3 von 13 Werktagen bist du pünktlich");
    expect(s.teile[1][1]).toBe("schlecht");
  });

  it("sagt, wenn alle Abfahrten etwa gleich verlässlich sind, und nennt die schnellste", () => {
    const d = { tagesart: "alle", tage: tage(10), nach: { name: "Bonn Hbf" },
      abfahrten: [abfahrt("07:00", "07:05", "RB 26", 30, [...Array(9).fill(31), 45]), abfahrt("07:15", "07:20", "RE 5", 30, [...Array(9).fill(26), 40])] };
    const s = antwortSatz(abfahrten(d), d, F);
    expect(s.art).toBe("gleich");
    expect(text(s)).toBe("Alle Abfahrten sind etwa gleich verlässlich. Am schnellsten bist du um 07:20 mit RE 5 in Bonn Hbf, meist nach 21 Minuten.");
  });

  it("nennt bei zu wenigen Tagen keine beste Abfahrt", () => {
    const s = antwortSatz(abfahrten(SONNTAG), SONNTAG, { vonH: 9, bisH: 12 });
    expect(s).toEqual({ art: "wenige", beste: "", teile: [["Bisher gibt es erst Daten von 3 Sonntagen. Das reicht noch nicht, um die beste Abfahrt zu nennen.", ""]] });
  });

  it("sagt, wenn es keine Verbindung gibt oder keine ankam", () => {
    const leer = { ...KOELN, abfahrten: [{ ab: "03:00", fahrten: tage(13).map((tag) => ({ tag, soll_min: null, ist_min: null, umstiege: 0, gerissen: false })) }] };
    expect(text(antwortSatz(abfahrten(leer), leer, { vonH: 3, bisH: 6 })))
      .toBe("Zwischen 3 und 6 Uhr fährt an keinem Werktag eine Verbindung von Köln Hbf nach Koblenz Hauptbahnhof.");
    const nie = { ...KOELN, abfahrten: [abfahrt("06:00", "06:01", "S19", 102, Array(13).fill(null))] };
    const s = antwortSatz(abfahrten(nie), nie, F);
    expect(s.art).toBe("keine");
    expect(text(s)).toBe("Laut Plan gibt es Verbindungen, aber an keinem Werktag kam eine davon in Koblenz Hauptbahnhof an.");
  });
});

describe("Sätze", () => {
  it("zählt die pünktlichen Tage in Worten", () => {
    expect(puenktlichSatz(12, 13, "werktag", "Koblenz")).toBe("An 12 von 13 Werktagen bist du pünktlich in Koblenz.");
    expect(puenktlichSatz(0, 3, "sonntag", "Koblenz")).toBe("An keinem der 3 Sonntage bist du pünktlich in Koblenz.");
    expect(puenktlichSatz(0, 1, "samstag", "Koblenz")).toBe("Am einzigen Samstag warst du nicht pünktlich in Koblenz.");
    expect(puenktlichSatz(4, 4, "alle", "Koblenz")).toBe("An allen 4 Tagen bist du pünktlich in Koblenz.");
  });

  it("nennt die Grundlage", () => {
    expect(grundlage(KOELN)).toBe("Grundlage sind 13 Werktage vom 30. November bis 16. Dezember, von Köln Hbf nach Koblenz Hauptbahnhof.");
    expect(grundlage({ tagesart: "samstag", tage: ["2026-12-12"] })).toBe("Grundlage ist ein Samstag, der 12. Dezember.");
    expect(grundlage({ tage: [] })).toBe("");
  });
});
