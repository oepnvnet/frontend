import { describe, expect, it } from "vitest";
import { dauer, seit, uebersicht } from "./aufzuege.ts";
import { teilweise } from "../../lib/testhilfe.ts";

describe("Aufzüge und Rolltreppen", () => {
  it("nennt Dauern in Worten", () => {
    expect(seit(0.4)).toBe("seit 24 Minuten");
    expect(seit(1.2)).toBe("seit einer Stunde");
    expect(seit(21.5)).toBe("seit 22 Stunden");
    expect(seit(80)).toBe("seit 3 Tagen");
    expect(dauer(1.5833)).toBe("1,6 Stunden");
    expect(dauer(4.08)).toBe("4,1 Stunden");
    expect(dauer(12)).toBe("12 Stunden");
  });

  it("sagt, was gerade steht, wie lange schon und wo, und führt jeden Bahnhof zu seiner Seite", () => {
    const d = {
      typen: [{ typ: "Aufzug", mehrzahl: "Aufzüge", gesamt: 2807, aus: 124 }, { typ: "Rolltreppe", mehrzahl: "Rolltreppen", gesamt: 994, aus: 72 }],
      dauer_mitte_h: 1.5833, dauer_dreiviertel_h: 4.083, neu_stunden: 24, neu: 424, behoben: 421,
      seit_stufen: [{ bis_h: 1, anzahl: 28 }, { bis_h: 6, anzahl: 0 }, { bis_h: 72, anzahl: 1 }, { bis_h: 0, anzahl: 60 }],
      aus: [
        { typ: "Aufzug", bahnhof: "Göttingen", beschreibung: "zu Gleis 4/5", stunden: 3.2 },
        { typ: "Aufzug", bahnhof: "Göttingen", beschreibung: "zu Gleis 1", stunden: 2 },
        { typ: "Rolltreppe", bahnhof: "Berlin Alexanderplatz", beschreibung: "zu Gleis 1/2", stunden: 1735, seit: 1791245343, seit_beginn: true, aus: true },
      ],
      aus_gesamt: 196,
      bahnhoefe: [{ bahnhof: "Berlin Hauptbahnhof", ausfaelle: 1324 }],
    };
    const u = uebersicht(teilweise(d));
    expect(u!.kopf).toBe("Gerade stehen 124 von 2.807 Aufzügen und 72 von 994 Rolltreppen still.");
    expect(u!.satz).toBe("Die Hälfte der Ausfälle war nach 1,6 Stunden vorbei, jeder vierte dauerte länger als 4,1 Stunden.");
    expect(u!.dauer.map((x) => [x.name, x.text])).toEqual([["unter einer Stunde", "28"], ["1 bis 3 Tage", "1"], ["über 3 Tage", "60"], ["seit dem 6. Oktober oder länger", "1"]]);
    expect(u!.jetzt.map((x) => [x.name, x.wert])).toEqual([["Göttingen", 2], ["Berlin Alexanderplatz", 1]]);
    expect(u!.jetzt[0].href).toBe("/ort/G%C3%B6ttingen");
    expect(u!.bahnhoefe[0]).toMatchObject({ text: "1.324 Ausfälle", href: "/ort/Berlin%20Hauptbahnhof" });
    expect(uebersicht(teilweise({ typen: [] }))).toBeNull();
  });
});
