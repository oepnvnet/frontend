import { describe, expect, it, vi } from "vitest";
import { ZUERST, fahrt, gleisNummer, hatMehr, ladeStunde, mehrText, nimmSeite, tafelAdresse, zugName } from "./tafel.ts";
import { teilweise } from "../../lib/testhilfe.ts";
import type { Tafelzeile } from "../../lib/antworten.ts";

// Zeilen aus GET /karte/tafel für Köln Hbf am 16.12.2026, Züge und S-Bahnen, gekürzt
const z = (soll: string, linie: string, nummer: string, richtung: string, mehr: Partial<Tafelzeile> = {}) => ({ soll: `2026-12-16T${soll}:00+01:00`, linie, nummer, richtung, gleis: "10 A-B", status: "planmäßig", verspaetung_min: 0, ...mehr });
const S6_SPAET = z("16:37", "S6", "31607", "Essen Hbf", { ist: "2026-12-16T17:03:00+01:00", verspaetung_min: 26 });
const SEITE_17 = { zeilen: [
  S6_SPAET,
  z("17:00", "S19", "32005", "Düren, Bf", { gleis: "11 B-C", verspaetung_min: 7 }),
  z("17:03", "RB24", "10457", "Euskirchen Bf", { gleis: "6 D-G", gleis_ist: "7 D-G", verspaetung_min: 2 }),
  z("17:05", "RB26", "25430", "Köln Messe/Deutz Bf", { gleis: "1 A-C", verspaetung_min: -2 }),
  z("17:11", "ICE 43", "106", "Hamburg-Altona", { gleis: "5", verspaetung_min: 9 }),
] };
// Die nächste Seite ab 17:11: die verspäteten Züge von vorher stehen wieder darauf
const SEITE_1711 = { zeilen: [
  S6_SPAET,
  z("17:11", "ICE 43", "106", "Hamburg-Altona", { gleis: "5", verspaetung_min: 9 }),
  z("17:14", "ICE 55", "2012", "Dortmund Hbf", { gleis: "4", status: "halt_entfaellt", verspaetung_min: undefined }),
  z("17:48", "S11", "33113", "D-Flughafen Terminal S U", { verspaetung_min: undefined, status: "ohne_echtzeit" }),
  z("18:02", "RE1", "26824", "Aachen, Hbf", { gleis: "9 D-G", verspaetung_min: 5 }),
] };

describe("tafelAdresse", () => {
  it("fragt ab einer Zeit, mit Verkehrsklassen nur bei einer Wahl", () => {
    expect(tafelAdresse({ ort: "Köln Hbf", art: "ab", verkehr: "alle" }, "2026-12-16 17:00"))
      .toBe("/karte/tafel?bahnhof=K%C3%B6ln+Hbf&art=ab&zeit=2026-12-16+17%3A00");
    expect(tafelAdresse({ ort: "Köln Hbf", art: "an", verkehr: "zuege" }, "2026-12-16 17:00")).toContain("&verkehr=zug%2Csbahn");
  });
});

describe("nimmSeite", () => {
  it("behält nur Fahrten der Stunde und weiß, wo die nächste Seite beginnt", () => {
    const s = nimmSeite({ zeilen: [] }, teilweise(SEITE_17), "2026-12-16", 17);
    expect(s.zeilen.map((x) => x.soll.slice(11, 16))).toEqual(["17:00", "17:03", "17:05", "17:11"]);
    expect(s.fertig).toBe(false);
    expect(s.weiter).toBe("2026-12-16 17:11");
  });

  it("zählt Fahrten von der vorigen Seite nicht doppelt und endet nach der Stunde", () => {
    const s = nimmSeite(nimmSeite({ zeilen: [] }, teilweise(SEITE_17), "2026-12-16", 17), teilweise(SEITE_1711), "2026-12-16", 17);
    expect(s.zeilen.map((x) => x.linie)).toEqual(["S19", "RB24", "RB26", "ICE 43", "ICE 55", "S11"]);
    expect(s.fertig).toBe(true);
    expect(s.weiter).toBeNull();
  });

  it("hört auf, wenn eine Seite nichts Neues bringt", () => {
    const eins = nimmSeite({ zeilen: [] }, teilweise(SEITE_17), "2026-12-16", 17);
    expect(nimmSeite(eins, teilweise(SEITE_17), "2026-12-16", 17).fertig).toBe(true);
  });

  it("nimmt aus einer leeren Seite nichts und ist fertig", () => {
    expect(nimmSeite({ zeilen: [] }, { zeilen: [] }, "2026-12-16", 3)).toMatchObject({ zeilen: [], fertig: true });
  });
});

describe("ladeStunde", () => {
  it("holt zuerst eine Seite und mit `alle` den Rest der Stunde", async () => {
    const hole = vi.fn(async (a) => (a.includes("17%3A00") ? SEITE_17 : SEITE_1711));
    const wahl = { ort: "Köln Hbf", art: "ab", verkehr: "zuege" };
    const erst = await ladeStunde(teilweise(hole), teilweise(wahl), "2026-12-16", 17);
    expect(hole).toHaveBeenCalledTimes(1);
    expect(erst.zeilen).toHaveLength(4);
    const ganz = await ladeStunde(teilweise(hole), teilweise(wahl), "2026-12-16", 17, { alle: true, stand: erst });
    expect(hole).toHaveBeenCalledTimes(2);
    expect(hole.mock.calls[1][0]).toContain("zeit=2026-12-16+17%3A11");
    expect(ganz).toMatchObject({ fertig: true });
    expect(ganz.zeilen).toHaveLength(6);
  });
});

describe("fahrt", () => {
  it("nimmt die Gleisnummer ohne Abschnitte, liefert ganze Uhrzeiten und meldet einen Wechsel", () => {
    expect(gleisNummer("10 A-B")).toBe("10");
    expect(fahrt(teilweise(SEITE_17.zeilen[2]))).toMatchObject({ zeit: "17:03", minute: "03", linie: "RB24", ziel: "Euskirchen Bf", gleis: "6", neuesGleis: "7", verspaetung: 2 });
    expect(fahrt(teilweise(z("17:03", "RB24", "1", "x", { gleis: "6 D-G", gleis_ist: "6" }))).neuesGleis).toBe("");
  });

  it("zählt zu früh als pünktlich und rundet Minuten", () => {
    expect(fahrt(teilweise(SEITE_17.zeilen[3])).verspaetung).toBe(0);
    expect(fahrt(teilweise(z("17:00", "S1", "1", "x", { verspaetung_min: 6.6 }))).verspaetung).toBe(7);
  });

  it("kennt Ausfälle und Fahrten ohne Echtzeit", () => {
    expect(fahrt(teilweise(SEITE_1711.zeilen[2]))).toMatchObject({ ausfall: true, verspaetung: 0 });
    // Ohne Meldung weiß niemand, ob die Fahrt pünktlich war: Fahrt sagt dann „ohne Echtzeit“
    expect(fahrt(teilweise(SEITE_1711.zeilen[3]))).toMatchObject({ ausfall: false, verspaetung: null, gleis: "10" });
  });
});

describe("mehr", () => {
  it("bietet alle an, wenn die Stunde mehr hat, als sie zeigt", () => {
    const viele = { zeilen: Array(ZUERST + 1).fill({}), fertig: true };
    expect(hatMehr(teilweise(viele))).toBe(true);
    expect(hatMehr(teilweise({ zeilen: [teilweise({})], fertig: true }))).toBe(false);
    expect(hatMehr(teilweise({ zeilen: [teilweise({})], fertig: false }))).toBe(true);
    expect(mehrText(teilweise(viele), 17, "ab", false)).toBe("Alle 9 Abfahrten um 17 Uhr");
    expect(mehrText(teilweise({ zeilen: [], fertig: false }), 17, "an", false)).toBe("Alle Ankünfte um 17 Uhr");
    expect(mehrText(teilweise(viele), 17, "ab", true)).toBe("Weniger zeigen");
  });
});

describe("zugName", () => {
  it("nennt den Zug so, wie der Server ihn kennt, damit die Fahrt zu seiner Seite führt", () => {
    expect(zugName(z("17:00", "S19", "32005", "Düren, Bf"))).toBe("S19 32005");
    expect(zugName({ linie: "Bus 106", nummer: "" })).toBe("");
  });
});

