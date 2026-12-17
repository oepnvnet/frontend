import { describe, expect, it } from "vitest";
import { lageSatz, minuteAus, ursachenSatz, uhrzeit, zeitpunkt, zusammen } from "./lage.js";

const text = (teile) => teile.map(([t]) => t).join("");

describe("Lage", () => {
  it("nimmt die Uhrzeit aus der Adresse, sonst heute jetzt und an anderen Tagen 8 Uhr", () => {
    const jetzt = new Date("2026-12-17T05:17:00Z"); // 6:17 in Deutschland
    expect(minuteAus("08:37", "2026-12-16", jetzt)).toBe(8 * 60 + 35);
    expect(minuteAus("", "2026-12-16", jetzt)).toBe(8 * 60);
    expect(minuteAus("25:00", "2026-12-17", jetzt)).toBe(6 * 60 + 15);
    expect(uhrzeit(8 * 60 + 5)).toBe("08:05");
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
    expect(text(lageSatz(z, 8 * 60, 30))).toBe("Zwischen 7:45 und 8:15 Uhr gab es 45 Ankünfte von Zügen und S-Bahnen, im Mittel 2,0 Minuten verspätet. 3 Halte fielen aus.");
    expect(lageSatz(zusammen({ halte: { features: [] } }), 0)).toBeNull();
  });

  it("liest die Summe des Servers, wenn er sie schickt, und braucht dann keine Halte", () => {
    const antwort = { zeit: "2026-12-16T08:00:00+01:00", halte_gesamt: 812,
      summe: { ankuenfte: 12345, ausfaelle: 17, mit_echtzeit: 11000, mittel_min: 1.84, halte: 812, abschnitte: 900 } };
    expect(zusammen(antwort)).toEqual({ ankuenfte: 12345, ausfaelle: 17, mittel: 1.84, halte: 812 });
    const ohneEchtzeit = zusammen({ summe: { ankuenfte: 3, ausfaelle: 0, mit_echtzeit: 0, mittel_min: null, halte: 2 } });
    expect(ohneEchtzeit.mittel).toBeNull();
    expect(text(lageSatz(ohneEchtzeit, 8 * 60))).toBe("Zwischen 7:45 und 8:15 Uhr gab es 3 Ankünfte von Zügen und S-Bahnen.");
  });

  it("nennt den häufigsten Grund des Tages", () => {
    const u = { nennungen: 100, gruppen: [
      { name: "Schon verspätet losgefahren", satz: "waren die Züge meist schon verspätet", anteil: 16 },
      { name: "Andere Züge im Weg", satz: "standen meist andere Züge im Weg", anteil: 52.3 },
    ] };
    expect(ursachenSatz(u, "Gestern")).toBe("Gestern standen meist andere Züge im Weg (52 % der Begründungen der DB). Danach: schon verspätet losgefahren (16 %).");
    expect(ursachenSatz({ nennungen: 0, gruppen: [] }, "Gestern")).toBe("");
  });
});
