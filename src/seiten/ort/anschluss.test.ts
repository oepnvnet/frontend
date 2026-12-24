import { describe, expect, it } from "vitest";
import { anschlussSatz, anschlussText, beschrifte, gesamt, punkte } from "./anschluss.ts";

// Aus GET /karte/anschluesse für Koblenz Hauptbahnhof am 16.12.2026, gekürzt
const paar = (von: string, herkunft: string, nach: string, ziel: string, geplant: number, gehalten: number, ausfall: number, puffer_min: number) => ({ von, herkunft, nach, ziel, geplant, gehalten, ausfall, puffer_min, verlust_min: 0 });
const KOBLENZ = {
  bahnhof: "Koblenz Hauptbahnhof", umstieg_min: 4, fenster_min: 30,
  geplant: 1318, gehalten: 1057, ausfall: 60, ohne_daten: 0,
  haeufig: [
    paar("RB26", "Mainz, Hauptbahnhof", "RB10", "Neuwied Bahnhof", 18, 17, 0, 12),
    paar("RB26", "Köln Messe/Deutz Bf", "RB27", "MG Hbf /Europaplatz", 15, 8, 0, 13),
    paar("RB23", "Limburg (Lahn) Bahnhof", "RE5", "Wesel Bahnhof", 14, 14, 0, 26),
  ],
  wacklig: [
    paar("RB26", "Köln Messe/Deutz Bf", "RB23", "Limburg (Lahn) Bahnhof", 4, 0, 0, 9),
    paar("RB26", "Köln Messe/Deutz Bf", "RB27", "MG Hbf /Europaplatz", 15, 8, 0, 13),
    paar("RE2", "Frankfurt (Main) Hauptbahnhof", "RB10", "Neuwied Bahnhof", 1, 0, 1, 13),
  ],
  hinweise: [],
};
// Köln Hbf: Umstiege ohne Echtzeit zählen nicht
const KOELN = { geplant: 32480, gehalten: 26160, ausfall: 1362, ohne_daten: 1010 };
// Eine Bushaltestelle: keine Umstiege, wacklig fehlt ganz
const BUSHALT = { umstieg_min: 4, fenster_min: 30, geplant: 0, gehalten: 0, ausfall: 0, ohne_daten: 0, haeufig: [], wacklig: null, hinweise: ["…"] };
const PUFFER = { bahnhof: "Koblenz Hauptbahnhof", faelle: 352, mitte: 3, puffer: 11, selten: 25, prozent: 80, ausfaelle: 3 };

describe("gesamt", () => {
  it("rechnet nur Umstiege mit Echtzeit oder Ausfall", () => {
    expect(gesamt(KOELN).n).toBe(31470);
    expect(gesamt(KOELN).anteil).toBeCloseTo(83.13, 1);
    expect(gesamt(BUSHALT)).toEqual({ n: 0, anteil: null });
  });
});

describe("anschlussSatz", () => {
  it("sagt, wie viele von zehn Anschlüssen hielten", () => {
    const s = anschlussSatz(KOBLENZ, "gestern");
    expect(s!.vorne + s!.zahl + s!.hinten).toBe("Gestern klappten 8 von 10 Umstiege zwischen Zügen.");
    expect(s!.stufe).toBe("zaeh");
    expect(anschlussSatz(BUSHALT, "gestern")).toBeNull();
  });

  it("nennt Zahl, den unsichersten Umstieg und den Puffer", () => {
    const text = anschlussText(KOBLENZ, PUFFER).map(([t]) => t).join("");
    expect(text).toBe("Am seltensten klappte RB26 → RB23 aus Köln Messe/Deutz Bf: 0 von 4 Mal. Plan hier 11 Minuten zum Umsteigen ein: so viel Verspätung hatten 8 von 10 Zügen höchstens.");
    expect(anschlussText(KOBLENZ, null).map(([t]) => t).join("")).not.toContain("Hier kamen");
  });
});

describe("punkte", () => {
  it("nimmt jedes Paar einmal und lässt seltene weg", () => {
    const p = punkte(KOBLENZ);
    expect(p.map((x) => x.name)).toEqual(["RB26 → RB10", "RB26 → RB27", "RB23 → RE5", "RB26 → RB23"]);
    expect(p[1]).toMatchObject({ minuten: 13, n: 15, stufe: "schlecht" });
    expect(p[1].wert).toBeCloseTo(8 / 15 * 10);
    expect(p[0].titel).toBe("RB26 aus Mainz, Hauptbahnhof → RB10 nach Neuwied Bahnhof: 17 von 18 Umstiegen klappten, 12 Minuten Zeit laut Plan");
    expect(punkte(BUSHALT)).toEqual([]);
  });

  it("führt jeden Punkt zur Reise von der Herkunft des ersten zum Ziel des zweiten Zugs", () => {
    expect(punkte(KOBLENZ)[0].href).toBe("/verbindung?von=Mainz%2C+Hauptbahnhof&nach=Neuwied+Bahnhof");
  });
});

describe("beschrifte", () => {
  const x = (m: number) => m * 10, y = (w: number) => 200 - w * 20;
  const p = (name: string, minuten: number, wert: number, n: number) => ({ name, minuten, wert, n });

  it("beschriftet den unsichersten Punkt und lässt Namen weg, die sich überdecken", () => {
    const l = beschrifte([p("A → B", 10, 9, 20), p("C → D", 10, 9.2, 10), p("E → F", 4, 0, 4)], x, y, 400);
    expect(l.map((q) => q.beschriftet)).toEqual([true, false, true]);
  });

  it("setzt Namen am rechten Rand nach links", () => {
    const l = beschrifte([p("RB26 → RB27", 38, 5, 9)], x, y, 400);
    expect(l[0]).toMatchObject({ beschriftet: true, links: true });
  });
});
