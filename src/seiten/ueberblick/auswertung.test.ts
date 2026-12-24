import { describe, expect, it } from "vitest";
import { ortAdresse, orteAuswerten, stundenAusPivot, tagAuswerten, teile } from "./auswertung.ts";
import { ORTE, PIVOT_15, PIVOT_5 } from "./beispiel.ts";
import { teilweise, voll } from "../../lib/testhilfe.ts";

const ohneStunde = (text: string, stunde: string) => text.split("\n").filter((z) => !z.startsWith(stunde)).join("\n");

describe("tagAuswerten", () => {
  const tag = voll(tagAuswerten(PIVOT_5, PIVOT_15));

  it("zählt den ganzen Tag wie der Server", () => {
    expect(tag.leer).toBe(false);
    expect(tag.halte).toBe(16125215);
    expect(tag.mit).toBe(13191555);
    // Die Kachel des Servers für denselben Tag sagt 91,3 % und 1,9 Minuten
    expect(tag.anteil).toBeCloseTo(91.3, 1);
    expect(tag.mittel).toBeCloseTo(1.88, 2);
  });

  it("teilt die Halte mit Echtzeit in vier Teile, die zusammen alles sind", () => {
    expect(tag.teile.map((t) => t.name)).toEqual(["pünktlich", "6 bis 15 Minuten zu spät", "mehr als 15 Minuten zu spät", "ausgefallen"]);
    const [p, mittel, spaet, aus] = tag.teile.map((t) => t.anteil);
    expect(p).toBeCloseTo(91.3, 1);
    expect(mittel).toBeCloseTo(6.59, 2);
    expect(spaet).toBeCloseTo(1.57, 2);
    expect(aus).toBeCloseTo(0.54, 2);
    expect(p + mittel + spaet + aus).toBeCloseTo(100, 6);
    expect(tag.teile.map((t) => t.stufe)).toEqual(["gut", "zaeh", "schlecht", undefined]);
  });

  it("zeigt ohne den zweiten Pivot nur die Teile, die sich belegen lassen", () => {
    const ohne = voll(tagAuswerten(PIVOT_5, null));
    expect(ohne.teile.map((t) => t.name)).toEqual(["pünktlich", "mehr als 5 Minuten zu spät", "ausgefallen"]);
    expect(ohne.teile[1].anteil).toBeCloseTo(6.59 + 1.57, 1);
  });

  it("nimmt den zweiten Pivot nicht, wenn er andere Halte zählt", () => {
    const anderer = voll(tagAuswerten(PIVOT_5, ohneStunde(PIVOT_15, "16 Uhr")));
    expect(anderer.teile.map((t) => t.name)).toEqual(["pünktlich", "mehr als 5 Minuten zu spät", "ausgefallen"]);
  });

  it("legt den Tag in 24 Stunden, die vollste ist 1 hoch", () => {
    expect(tag.verlauf).toHaveLength(24);
    expect(tag.verlauf.map((w) => w.stunde)).toEqual([...Array(24).keys()]);
    const vollste = tag.verlauf.reduce((a, b) => (b.last > a.last ? b : a));
    expect(vollste).toMatchObject({ stunde: 7, last: 1 });
    expect(tag.verlauf[16].anteil).toBeCloseTo(84.87, 2);
    expect(tag.verlauf[3].last).toBeCloseTo(16686 / 1274239, 6);
  });

  it("endet den Verlauf vor der ersten Stunde ohne Daten", () => {
    expect(voll(tagAuswerten(ohneStunde(PIVOT_5, "05 Uhr"))).verlauf.map((w) => w.stunde)).toEqual([0, 1, 2, 3, 4]);
  });

  it("erkennt einen Tag ohne Halte", () => {
    const kopf = PIVOT_5.split("\n")[0] + "\n";
    expect(tagAuswerten(kopf, kopf)).toEqual({ leer: true, halte: 0 });
    expect(tagAuswerten("")).toEqual({ leer: true, halte: 0 });
  });
});

describe("stundenAusPivot", () => {
  it("liest die Stunde aus „16 Uhr“ und sortiert", () => {
    const s = stundenAusPivot(PIVOT_5);
    expect(s[0]).toMatchObject({ stunde: 0, halte: 12687, mit: 7267, puenktlich: 6765, gefahren: 7230, ausgefallen: 37, mittel: 1.34 });
    expect(s.at(-1)!.stunde).toBe(23);
  });
});

describe("teile", () => {
  it("lässt leere Teile weg", () => {
    expect(teile({ mit: 10, puenktlich: 9, gefahren: 10, ausgefallen: 0, bis15: 10 }).map((t) => t.name)).toEqual(["pünktlich", "6 bis 15 Minuten zu spät"]);
  });
});

describe("orteAuswerten", () => {
  const orte = orteAuswerten(ORTE);

  it("nimmt die Orte mit den meisten Halten und genug Echtzeit, lässt aber kaputte Datenströme wie Ulm weg", () => {
    expect(orte.map((o) => o.name)).not.toContain("Bad Kreuznach");
    expect(orte.map((o) => o.name)).not.toContain("Ulm");
    expect(orte).toHaveLength(12);
    expect(orte[0]).toEqual({ name: "Berlin", bahnhof: "S+U Berlin Hauptbahnhof", lon: 13.369075, lat: 52.525604, anteil: 94.2, gewicht: 3 });
  });

  it("bereinigt Verwaltungszusätze im Namen, behält aber den Servernamen für die Adresse, und lässt „unbekannt“ weg", () => {
    const gemischt = {
      orte: [
        { name: "Essen (Kreisfreie Stadt Essen)", bahnhof: "Essen Hbf", lon: 7.01, lat: 51.45, halte: 50000, mit_echtzeit: 45000, puenktlichkeit: 91 },
        { name: "unbekannt", bahnhof: "X", lon: 10, lat: 51, halte: 40000, mit_echtzeit: 35000, puenktlichkeit: 93 },
      ],
    };
    const aus = orteAuswerten(teilweise(gemischt));
    expect(aus).toHaveLength(1);
    expect(aus[0].name).toBe("Essen");
    expect(ortAdresse(aus[0])).toBe("/ort/Essen%20(Kreisfreie%20Stadt%20Essen)");
  });

  it("gibt den zehn größten einen Namen auf der Karte", () => {
    expect(orte.map((o) => o.gewicht)).toEqual([3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 2, 2]);
    expect(orteAuswerten(ORTE, 4).map((o) => o.name)).toEqual(["Berlin", "Hamburg", "München", "Frankfurt am Main"]);
  });

  it("kommt mit einer leeren Antwort zurecht", () => {
    expect(orteAuswerten({ orte: [] })).toEqual([]);
    expect(orteAuswerten(null)).toEqual([]);
  });
});

describe("ortAdresse", () => {
  it("führt zur Stadt, nicht zu ihrem größten Bahnhof", () => {
    const ort = { name: "Frankfurt am Main", bahnhof: "Frankfurt (Main) Hbf" };
    expect(ortAdresse(ort, "2026-12-15")).toBe("/ort/Frankfurt%20am%20Main?tag=2026-12-15");
    expect(ortAdresse(ort)).toBe("/ort/Frankfurt%20am%20Main");
  });
});
