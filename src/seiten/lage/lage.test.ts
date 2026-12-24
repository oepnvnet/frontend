import { describe, expect, it } from "vitest";
import { entstehungZeilen, fensterMitte, fensterText, lageAdresse, letzteMinute, verkehrAus, lageSatz, minuteAus, stundenDesTags, tagFrage, ursachenSatz, ursachenZeilen, uhrzeit, zeitpunkt, zusammen } from "./lage.ts";
import { teilweise } from "../../lib/testhilfe.ts";

const text = (teile: [string, ...unknown[]][]) => teile.map(([t]) => t).join("");

describe("Lage", () => {
  it("nimmt die Uhrzeit aus der Adresse, sonst heute jetzt und an anderen Tagen 8 Uhr", () => {
    const jetzt = new Date("2026-12-17T05:17:00Z"); // 6:17 in Deutschland
    expect(minuteAus("08:37", "2026-12-16", jetzt)).toBe(8 * 60 + 35);
    expect(minuteAus("", "2026-12-16", jetzt)).toBe(8 * 60);
    expect(minuteAus("25:00", "2026-12-17", jetzt)).toBe(6 * 60 + 15);
    expect(uhrzeit(8 * 60 + 5)).toBe("08:05");
  });

  it("endet heute bei jetzt und zählt keine Fahrten, die erst noch kommen", () => {
    const jetzt = new Date("2026-12-24T18:26:00Z"); // 19:26 in Deutschland
    expect(uhrzeit(minuteAus("20:05", "2026-12-24", jetzt))).toBe("19:25");
    expect(uhrzeit(minuteAus("20:05", "2026-12-23", jetzt))).toBe("20:05");
    expect(uhrzeit(letzteMinute("2026-12-23", jetzt))).toBe("23:55");
    const mitte = fensterMitte(19 * 60 + 25, "2026-12-24", 30, jetzt);
    expect(fensterText(mitte, 30)).toBe("Zwischen 18:55 und 19:25 Uhr");
    expect(fensterMitte(8 * 60, "2026-12-24", 30, jetzt)).toBe(8 * 60);
  });

  it("nimmt das Verkehrsmittel aus der Adresse in jede Frage mit", () => {
    const bus = verkehrAus("bus");
    expect(lageAdresse("2026-12-23", 1020, "ist", bus)).toContain("verkehr=bus");
    expect(tagFrage("2026-12-23", bus).filter[0].werte).toEqual(["Bus"]);
    expect(lageSatz({ ankuenfte: 9, ausfaelle: 0, mittel: 1 }, 1020, 30, { was: bus.was })!.kopf[0][0]).toBe("Um 17:00 Uhr kamen Busse im Schnitt ");
    expect(verkehrAus("zug,sbahn,stadtbahn,bus").wert).toBe("zug,sbahn");
  });

  it("fragt den Zeitpunkt in deutscher Ortszeit, auch im Sommer", () => {
    expect(zeitpunkt("2026-12-16", 8 * 60)).toBe("2026-12-16T08:00:00+01:00");
    expect(zeitpunkt("2026-07-01", 8 * 60 + 30)).toBe("2026-07-01T08:30:00+02:00");
  });

  it("fasst die Halte zum Zeitpunkt zusammen, gewogen mit ihren Ankünften", () => {
    const antwort = { halte_gesamt: 3, halte: { features: [
      { properties: { n: 30, a: 1, m: 1, e: 100 } },
      { properties: { n: 10, a: 0, m: 5, e: 100 } },
      { properties: { n: 5, a: 2, m: null, e: 0 } },
    ] } };
    const z = zusammen(antwort);
    expect(z).toMatchObject({ ankuenfte: 45, ausfaelle: 3, mittel: 2 });
    expect(text(lageSatz(z, 8 * 60, 30)!.kopf)).toBe("Um 08:00 Uhr kamen Züge und S-Bahnen im Schnitt 2,0 Minuten später als geplant.");
    expect(text(lageSatz(z, 8 * 60, 30)!.satz)).toBe("Zwischen 7:45 und 8:15 Uhr hielten sie zusammen 45-mal, dazu fielen 3 Halte aus.");
    expect(lageSatz(zusammen({ halte: { features: [] } }), 0)).toBeNull();
  });

  it("liest die Summe des Servers, wenn er sie schickt, und braucht dann keine Halte", () => {
    const antwort = { zeit: "2026-12-16T08:00:00+01:00", halte_gesamt: 812,
      summe: { ankuenfte: 12345, ausfaelle: 17, mit_echtzeit: 11000, mittel_min: 1.84, halte: 812, abschnitte: 900 } };
    expect(zusammen(antwort)).toEqual({ ankuenfte: 12345, ausfaelle: 17, mittel: 1.84, halte: 812 });
    const ohneEchtzeit = zusammen(teilweise({ summe: { ankuenfte: 3, ausfaelle: 0, mit_echtzeit: 0, mittel_min: null, halte: 2 } }));
    expect(ohneEchtzeit.mittel).toBeNull();
    expect(text(lageSatz(ohneEchtzeit, 8 * 60)!.kopf)).toBe("Um 08:00 Uhr wurden für Züge und S-Bahnen keine tatsächlichen Zeiten gemeldet.");
    expect(text(lageSatz(ohneEchtzeit, 8 * 60)!.satz)).toBe("Zwischen 7:45 und 8:15 Uhr hielten sie zusammen 3-mal.");
  });

  it("nennt den häufigsten Grund des Tages", () => {
    const u = { nennungen: 100, gruppen: [
      { name: "Schon verspätet losgefahren", satz: "waren die Züge meist schon verspätet", anteil: 16 },
      { name: "Andere Züge im Weg", satz: "standen meist andere Züge im Weg", anteil: 52.3 },
    ] };
    expect(ursachenSatz(teilweise(u), "Gestern")).toBe("Gestern standen meist andere Züge im Weg (52 % der Begründungen der DB). Danach: schon verspätet losgefahren (16 %).");
    expect(ursachenSatz(teilweise({ nennungen: 0, gruppen: [] }), "Gestern")).toBe("");
  });
});

describe("Lage als Bild", () => {
  it("zeichnet den Tag der Züge und S-Bahnen Stunde für Stunde, alle 24 Stunden", () => {
    expect(tagFrage("2026-12-16").filter).toEqual([{ dimension: "verkehrsmittel", operator: "ist", werte: ["Zug", "S-Bahn"] }]);
    const d = { verlauf: [{ wert: "2026-12-16 08", kennzahl: 85, mit_echtzeit: 900 }, { wert: "2026-12-16 09", kennzahl: 90, mit_echtzeit: 0 }] };
    const s = stundenDesTags(teilweise(d), "2026-12-16");
    expect(s).toHaveLength(24);
    expect(s[8]).toEqual({ zeit: "2026-12-16 08", wert: 85, wenig: false });
    expect(s[9].wert).toBeNull();
  });

  it("zeigt die Gründe als Rangfolge und die Abschnitte mit dem Halt danach", () => {
    const u = { gruppen: [{ name: "Schon verspätet losgefahren", anteil: 16 }, { name: "Andere Züge im Weg", anteil: 52.4 }] };
    expect(ursachenZeilen(teilweise(u)).map((z) => [z.name, z.text])).toEqual([["Andere Züge im Weg", "52\u00a0%"], ["Schon verspätet losgefahren", "16\u00a0%"]]);
    const e = [{ von: "Köln Messe/Deutz Bf", nach: "Köln Hbf", minuten: 610, faelle: 263 }];
    expect(entstehungZeilen(teilweise(e))[0]).toEqual({ name: "Köln Messe/Deutz Bf → Köln Hbf", wert: 610, text: "610 min", href: "/ort/K%C3%B6ln%20Hbf" });
    expect(entstehungZeilen(null)).toEqual([]);
  });
});
