import { describe, expect, it } from "vitest";
import { anzeigeAdresse, anzeigeZeilen, naechsteZeit, ortszeit } from "./anzeige.ts";
import { teilweise } from "../../lib/testhilfe.ts";
import type { Tafelzeile } from "../../lib/antworten.ts";

const jetzt = new Date("2026-12-17T07:05:30Z"); // 8:05 in Deutschland
const z = (hm: string, rest: Partial<Tafelzeile> = {}) => ({ soll: `2026-12-17T${hm}:00+01:00`, linie: "RE5", richtung: "Koblenz Hbf", gleis: "4", ...rest });

describe("Anzeige", () => {
  it("fragt ab einer Minute vor jetzt in deutscher Ortszeit", () => {
    expect(ortszeit(jetzt)).toBe("2026-12-17 08:05");
    expect(anzeigeAdresse({ ort: "Kassel Hbf", art: "ab", verkehr: "zuege" }, jetzt)).toBe("/karte/tafel?bahnhof=Kassel+Hbf&art=ab&zeit=2026-12-17+08%3A04&verkehr=zug%2Csbahn");
  });

  it("zeigt, was noch nicht weg ist, jede Fahrt einmal und nach Plan geordnet", () => {
    const seiten = [
      { zeilen: [z("08:00"), z("08:01", { verspaetung_min: 6, linie: "RB1" }), z("08:07", { status: "ausgefallen", linie: "S1" })] },
      { zeilen: [z("08:07", { status: "ausgefallen", linie: "S1" }), z("08:10", { gleis_ist: "5", verspaetung_min: 12, linie: "ICE 1", nummer: "1021" }), z("08:12", { verspaetung_min: 0, linie: "RE2" })] },
    ];
    const zeilen = anzeigeZeilen(teilweise(seiten), jetzt);
    // 8:00 ist weg, 8:01 mit sechs Minuten kommt erst um 8:07
    expect(zeilen.map((x) => [x.zeit, x.linie, x.gleis, x.neuesGleis, x.hinweis, x.stufe])).toEqual([
      ["08:01", "RB1", "4", false, "+6", "zaeh"],
      ["08:07", "S1", "4", false, "fällt aus", "schlecht"],
      ["08:10", "ICE 1021", "5", true, "+12", "schlecht"],
      ["08:12", "RE2", "4", false, "", ""],
    ]);
    expect(anzeigeZeilen(teilweise(seiten), jetzt, 2)).toHaveLength(2);
  });

  it("fragt die nächste Seite ab der letzten Zeile", () => {
    expect(naechsteZeit({ zeilen: [teilweise(z("08:10")), teilweise(z("08:40"))] })).toBe("2026-12-17 08:40");
    expect(naechsteZeit({ zeilen: [] })).toBeNull();
  });
});
