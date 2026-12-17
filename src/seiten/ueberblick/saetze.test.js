import { describe, expect, it } from "vitest";
import { orteAuswerten, tagAuswerten } from "./auswertung.js";
import { ORTE, PIVOT_15, PIVOT_5 } from "./beispiel.js";
import { satzEchtzeit, satzLeer, satzMittel, satzOrte, satzTag, satzVerlauf, tagLang } from "./saetze.js";

const jetzt = new Date("2026-12-17T10:00:00Z");

// Ein Tag aus Stunden mit gleich vielen Halten; `anteile` ab 0 Uhr
const stunden = (anteile) => anteile.map((anteil, stunde) => ({ stunde, anteil, halte: 1000 }));

describe("satzTag", () => {
  it("sagt, wie viele von zehn Halten pünktlich waren", () => {
    expect(satzTag(91.3, "Gestern")).toEqual({ vor: "Gestern waren Bus und Bahn in Deutschland bei", zahl: "9 von 10", nach: "Halten pünktlich.", stufe: "gut", von: 9 });
    expect(satzTag(78.4, "Am 3. Dezember")).toMatchObject({ zahl: "8 von 10", stufe: "zaeh", von: 8 });
    expect(satzTag(61, "Gestern")).toMatchObject({ zahl: "6 von 10", stufe: "schlecht" });
  });

  it("sagt beim laufenden Tag „bisher“ und übertreibt am Rand nicht", () => {
    expect(satzTag(91.3, "Heute", { heute: true }).vor).toBe("Heute waren Bus und Bahn in Deutschland bisher bei");
    expect(satzTag(96, "Gestern")).toMatchObject({ zahl: "fast allen", nach: "Halten pünktlich.", von: 10 });
    expect(satzTag(3, "Gestern")).toMatchObject({ zahl: "weniger als 1 von 10", von: 0 });
  });
});

describe("satzEchtzeit und satzMittel", () => {
  it("nennt die Halte mit Echtzeit und alle Halte", () => {
    expect(satzEchtzeit(13191555, 16125215)).toEqual({ mit: "13,2 Millionen", alle: "16,1 Millionen" });
    expect(satzEchtzeit(500, 500)).toEqual({ mit: "500", alle: "" });
  });

  it("nennt die mittlere Verspätung in Minuten", () => {
    expect(satzMittel(1.883)).toEqual({ vor: "Im Schnitt kamen sie", fett: "1,9 Minuten", nach: "später als geplant." });
    expect(satzMittel(-0.3)).toMatchObject({ fett: "0,3 Minuten", nach: "früher als geplant." });
    expect(satzMittel(0.02)).toMatchObject({ fett: "pünktlich", nach: "an." });
    expect(satzMittel(null)).toBeNull();
  });
});

describe("satzVerlauf", () => {
  it("findet die Senke am Nachmittag des 16. Dezember", () => {
    const tag = tagAuswerten(PIVOT_5, PIVOT_15);
    expect(satzVerlauf(tag.verlauf, tag.anteil)).toBe("Am Nachmittag kamen Bus und Bahn öfter zu spät, um 16 Uhr am häufigsten");
  });

  it("sagt, wenn es den ganzen Tag gleich lief", () => {
    const ruhig = stunden([93, 94, 92, 93, 95, 94, 93, 92, 93, 94]);
    expect(satzVerlauf(ruhig, 93.3)).toBe("Den ganzen Tag waren Bus und Bahn jede Stunde etwa gleich pünktlich");
    expect(satzVerlauf(ruhig, 93.3, { heute: true })).toBe("Bisher waren Bus und Bahn jede Stunde etwa gleich pünktlich");
    expect(satzVerlauf(stunden([75, 77, 76, 78, 77]), 76.6)).toBe("Den ganzen Tag waren Bus und Bahn jede Stunde etwa gleich pünktlich");
  });

  it("nennt die Tageszeit, in der die meisten Stunden der Senke liegen", () => {
    // 6 bis 8 Uhr schlecht, sonst gut: der Morgen
    const morgen = stunden([95, 95, 95, 95, 95, 94, 80, 70, 79, 93, 95, 95, 95, 95, 95, 95, 95, 95]);
    expect(satzVerlauf(morgen, 91)).toBe("Am Morgen kamen viele Busse und Bahnen zu spät, um 7 Uhr die meisten");
    // Eine leichte Delle am Abend
    const abend = stunden([97, 97, 97, 97, 97, 97, 97, 97, 97, 97, 97, 97, 97, 97, 97, 97, 97, 97, 96, 92, 91, 95, 97, 97]);
    expect(satzVerlauf(abend, 96.5)).toBe("Am Abend waren Bus und Bahn etwas weniger pünktlich, um 20 Uhr am wenigsten");
  });

  it("zählt zur Senke nur Stunden, die näher an der schlechtesten liegen als am Tag", () => {
    // 12 und 13 Uhr tief, danach vier Stunden leicht darunter: die Senke ist der Mittag, nicht der Nachmittag
    const mittag = stunden([95, 95, 95, 95, 95, 95, 95, 95, 95, 95, 95, 95, 84, 80, 87, 87, 87, 87, 95, 95]);
    expect(satzVerlauf(mittag, 92)).toBe("Am Mittag kamen viele Busse und Bahnen zu spät, um 13 Uhr die meisten");
    const vierzehn = stunden([95, 95, 95, 95, 95, 95, 95, 95, 95, 95, 95, 95, 95, 95, 86, 95, 95]);
    expect(satzVerlauf(vierzehn, 94.5)).toBe("Am Nachmittag kamen Bus und Bahn öfter zu spät, um 14 Uhr am häufigsten");
  });

  it("lässt Stunden mit wenig Verkehr aus der Aussage", () => {
    const nacht = stunden([60, 95, 95, 95, 95, 95]);
    nacht[0].halte = 50; // kaum Halte, sehr unpünktlich
    expect(satzVerlauf(nacht, 95)).toBe("Den ganzen Tag waren Bus und Bahn jede Stunde etwa gleich pünktlich");
  });

  it("sagt, bis wann es Daten gibt, wenn es erst wenige Stunden sind", () => {
    expect(satzVerlauf(stunden([95, 90]), 93, { heute: true })).toBe("Bisher gibt es Daten bis 2 Uhr");
    expect(satzVerlauf([], 90)).toBe("");
  });
});

describe("satzOrte", () => {
  const orte = orteAuswerten(ORTE);

  it("nennt die Marke, über der die meisten Orte liegen, und einen Ausreißer", () => {
    expect(satzOrte(orte)).toBe("In den meisten großen Orten waren über 90 Prozent pünktlich, in Ulm nur 41 Prozent");
    expect(satzOrte(orte.filter((o) => o.name !== "Ulm"))).toBe("In den meisten großen Orten waren über 90 Prozent pünktlich, in Köln nur 84 Prozent");
    expect(satzOrte(orte.filter((o) => !["Ulm", "Köln", "Düsseldorf"].includes(o.name)))).toBe("In den meisten großen Orten waren über 90 Prozent pünktlich");
    expect(satzOrte(orte, { heute: true })).toMatch(/^In den meisten großen Orten waren bisher über 90 Prozent pünktlich/);
  });

  it("sagt auch, wenn die meisten schlecht lagen", () => {
    expect(satzOrte([{ name: "A", anteil: 70 }, { name: "B", anteil: 75 }, { name: "C", anteil: 85 }])).toBe("In den meisten großen Orten waren unter 80 Prozent pünktlich");
    expect(satzOrte([{ name: "A", anteil: 86 }, { name: "B", anteil: 88 }, { name: "C", anteil: 91 }])).toBe("In den meisten großen Orten waren über 85 Prozent pünktlich");
    expect(satzOrte(orte.slice(0, 2))).toBe("");
  });
});

describe("satzLeer und tagLang", () => {
  it("sagt, dass es für den Tag nichts gibt, und warum, wenn bekannt", () => {
    expect(satzLeer("2026-12-17", { jetzt })).toEqual({ titel: "Für heute gibt es noch keine Daten.", text: "" });
    expect(satzLeer("2026-10-01", { jetzt, beginn: "2026-10-06" })).toEqual({
      titel: "Für den 1. Oktober gibt es keine Daten.",
      text: "oepnv.net sammelt erst seit dem 6. Oktober 2026.",
    });
    expect(satzLeer("2026-11-02", { jetzt, beginn: "2026-10-06" }).text).toBe("");
  });

  it("schreibt das Jahr nur, wenn es nicht dieses ist", () => {
    expect(tagLang("2026-12-03", { jetzt })).toBe("3. Dezember");
    expect(tagLang("2025-12-03", { jetzt })).toBe("3. Dezember 2025");
  });
});
