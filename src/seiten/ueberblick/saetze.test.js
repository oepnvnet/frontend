import { describe, expect, it } from "vitest";
import { orteAuswerten, tagAuswerten } from "./auswertung.js";
import { ORTE, PIVOT_15, PIVOT_5 } from "./beispiel.js";
import { satzEchtzeit, satzLeer, satzMittel, satzOrte, satzTag, satzVerlauf, tagLang } from "./saetze.js";

const jetzt = new Date("2026-12-17T10:00:00Z");

// Ein Tag aus Stunden mit gleich vielen Halten; `anteile` ab 0 Uhr
const stunden = (anteile) => anteile.map((anteil, stunde) => ({ stunde, anteil, halte: 1000 }));

describe("satzTag", () => {
  it("sagt, wie viele von zehn Halten pünktlich waren", () => {
    expect(satzTag(91.3, "Gestern")).toEqual({ vor: "Gestern waren in Deutschland", zahl: "9 von 10", nach: "Halten pünktlich.", stufe: "gut", von: 9 });
    expect(satzTag(78.4, "Am 3. Dezember")).toMatchObject({ zahl: "8 von 10", stufe: "zaeh", von: 8 });
    expect(satzTag(61, "Gestern")).toMatchObject({ zahl: "6 von 10", stufe: "schlecht" });
  });

  it("sagt beim laufenden Tag „bisher“ und übertreibt am Rand nicht", () => {
    expect(satzTag(91.3, "Heute", { heute: true }).vor).toBe("Heute waren in Deutschland bisher");
    expect(satzTag(96, "Gestern")).toMatchObject({ zahl: "fast alle", nach: "Halte pünktlich.", von: 10 });
    expect(satzTag(3, "Gestern")).toMatchObject({ zahl: "weniger als 1 von 10", von: 0 });
  });
});

describe("satzEchtzeit und satzMittel", () => {
  it("nennt die Halte mit Echtzeit und alle Halte", () => {
    expect(satzEchtzeit(13191555, 16125215)).toEqual({ mit: "13,2 Millionen", alle: "16,1 Millionen" });
    expect(satzEchtzeit(500, 500)).toEqual({ mit: "500", alle: "" });
  });

  it("nennt die mittlere Verspätung in Minuten", () => {
    expect(satzMittel(1.883)).toEqual({ vor: "Im Mittel kamen Bus und Bahn", fett: "1,9 Minuten", nach: "später an." });
    expect(satzMittel(-0.3)).toMatchObject({ fett: "0,3 Minuten", nach: "früher an." });
    expect(satzMittel(0.02)).toMatchObject({ fett: "pünktlich", nach: "an." });
    expect(satzMittel(null)).toBeNull();
  });
});

describe("satzVerlauf", () => {
  it("findet die Senke am Nachmittag des 16. Dezember", () => {
    const tag = tagAuswerten(PIVOT_5, PIVOT_15);
    expect(satzVerlauf(tag.verlauf, tag.anteil)).toBe("Am Nachmittag wurde es zäh, um 16 Uhr am meisten");
  });

  it("sagt, wenn es den ganzen Tag gleich lief", () => {
    const ruhig = stunden([93, 94, 92, 93, 95, 94, 93, 92, 93, 94]);
    expect(satzVerlauf(ruhig, 93.3)).toBe("Den ganzen Tag lief es gleichmäßig");
    expect(satzVerlauf(ruhig, 93.3, { heute: true })).toBe("Bisher lief es gleichmäßig");
    expect(satzVerlauf(stunden([75, 77, 76, 78, 77]), 76.6)).toBe("Den ganzen Tag lief es gleichmäßig schlecht");
  });

  it("nennt die Tageszeit, in der die meisten Stunden der Senke liegen", () => {
    // 6 bis 8 Uhr schlecht, sonst gut: der Morgen
    const morgen = stunden([95, 95, 95, 95, 95, 94, 80, 70, 79, 93, 95, 95, 95, 95, 95, 95, 95, 95]);
    expect(satzVerlauf(morgen, 91)).toBe("Am Morgen lief es schlecht, um 7 Uhr am schlechtesten");
    // Eine leichte Delle am Abend
    const abend = stunden([97, 97, 97, 97, 97, 97, 97, 97, 97, 97, 97, 97, 97, 97, 97, 97, 97, 97, 96, 92, 91, 95, 97, 97]);
    expect(satzVerlauf(abend, 96.5)).toBe("Am Abend ließ es etwas nach, um 20 Uhr am meisten");
  });

  it("zählt zur Senke nur Stunden, die näher an der schlechtesten liegen als am Tag", () => {
    // 12 und 13 Uhr tief, danach vier Stunden leicht darunter: die Senke ist der Mittag, nicht der Nachmittag
    const mittag = stunden([95, 95, 95, 95, 95, 95, 95, 95, 95, 95, 95, 95, 84, 80, 87, 87, 87, 87, 95, 95]);
    expect(satzVerlauf(mittag, 92)).toBe("Am Mittag lief es schlecht, um 13 Uhr am schlechtesten");
    const vierzehn = stunden([95, 95, 95, 95, 95, 95, 95, 95, 95, 95, 95, 95, 95, 95, 86, 95, 95]);
    expect(satzVerlauf(vierzehn, 94.5)).toBe("Am Nachmittag wurde es zäh, um 14 Uhr am meisten");
  });

  it("lässt Stunden mit wenig Verkehr aus der Aussage", () => {
    const nacht = stunden([60, 95, 95, 95, 95, 95]);
    nacht[0].halte = 50; // kaum Halte, sehr unpünktlich
    expect(satzVerlauf(nacht, 95)).toBe("Den ganzen Tag lief es gleichmäßig");
  });

  it("sagt, bis wann es Daten gibt, wenn es erst wenige Stunden sind", () => {
    expect(satzVerlauf(stunden([95, 90]), 93, { heute: true })).toBe("Bisher liegen Daten bis 2 Uhr vor");
    expect(satzVerlauf([], 90)).toBe("");
  });
});

describe("satzOrte", () => {
  const orte = orteAuswerten(ORTE);

  it("nennt die Marke, über der die meisten Orte liegen, und einen Ausreißer", () => {
    expect(satzOrte(orte)).toBe("Die meisten großen Orte lagen über 90 Prozent, Ulm nur bei 41 Prozent");
    expect(satzOrte(orte.filter((o) => o.name !== "Ulm"))).toBe("Die meisten großen Orte lagen über 90 Prozent, Köln nur bei 84 Prozent");
    expect(satzOrte(orte.filter((o) => !["Ulm", "Köln", "Düsseldorf"].includes(o.name)))).toBe("Die meisten großen Orte lagen über 90 Prozent");
    expect(satzOrte(orte, { heute: true })).toMatch(/^Die meisten großen Orte liegen bisher über 90 Prozent/);
  });

  it("sagt auch, wenn die meisten schlecht lagen", () => {
    expect(satzOrte([{ name: "A", anteil: 70 }, { name: "B", anteil: 75 }, { name: "C", anteil: 85 }])).toBe("Die meisten großen Orte lagen unter 80 Prozent");
    expect(satzOrte([{ name: "A", anteil: 86 }, { name: "B", anteil: 88 }, { name: "C", anteil: 91 }])).toBe("Die meisten großen Orte lagen über 85 Prozent");
    expect(satzOrte(orte.slice(0, 2))).toBe("");
  });
});

describe("satzLeer und tagLang", () => {
  it("sagt, dass es für den Tag nichts gibt, und warum, wenn bekannt", () => {
    expect(satzLeer("2026-12-17", { jetzt })).toEqual({ titel: "Für heute liegen noch keine Daten vor.", text: "" });
    expect(satzLeer("2026-10-01", { jetzt, beginn: "2026-10-06" })).toEqual({
      titel: "Für den 1. Oktober liegen keine Daten vor.",
      text: "Die Aufzeichnung beginnt am 6. Oktober 2026.",
    });
    expect(satzLeer("2026-11-02", { jetzt, beginn: "2026-10-06" }).text).toBe("");
  });

  it("schreibt das Jahr nur, wenn es nicht dieses ist", () => {
    expect(tagLang("2026-12-03", { jetzt })).toBe("3. Dezember");
    expect(tagLang("2025-12-03", { jetzt })).toBe("3. Dezember 2025");
  });
});
