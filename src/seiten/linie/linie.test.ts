import { describe, expect, it } from "vitest";
import { linieAuswerten, linienfrage, linienName, richtungen, wannSatz } from "./linie.ts";
import { teilweise, voll } from "../../lib/testhilfe.ts";

const jetzt = new Date("2026-12-17T10:00:00Z");
const L = "RE5 · National Express";
const text = (teile: [string, ...unknown[]][]) => teile.map(([t]) => t).join("");

describe("Linie", () => {
  it("fragt vier Wochen bis gestern mit der Linie als Bedingung", () => {
    const f = linienfrage(L, jetzt);
    expect(f).toMatchObject({ von: "2026-11-19", bis: "2026-12-16", verlauf: true, filter: [{ dimension: "linie", operator: "ist", werte: [L] }] });
    expect(f.listen.map((l) => l.dimension)).toEqual(["stunde", "wochentag"]);
    expect(linienName(L)).toEqual({ kurz: "RE5", betreiber: "National Express" });
  });

  it("zeigt jeden Tag des Zeitraums, auch ohne Fahrt, und jeder Tag führt nach Erkunden", () => {
    const d = {
      halte: 900, von: "2026-12-14", bis: "2026-12-16", kacheln: [{ kennzahl: "puenktlichkeit", wert: 54.3 }, { kennzahl: "mittel", wert: 9.8 }, { kennzahl: "ausfall", wert: 3 }],
      verlauf: [{ wert: "2026-12-14", kennzahl: 50, mit_echtzeit: 400 }, { wert: "2026-12-16", kennzahl: 61, mit_echtzeit: 5 }],
      listen: [
        { dimension: "stunde", eintraege: [{ wert: "07 Uhr", kennzahl: 60.8, mit_echtzeit: 1390 }, { wert: "08 Uhr", kennzahl: 40, mit_echtzeit: 3 }] },
        { dimension: "wochentag", eintraege: [{ wert: "Montag", kennzahl: 50, mit_echtzeit: 400 }] },
      ],
    };
    const z = voll(linieAuswerten(teilweise(d), L, jetzt));
    expect(z.kopf).toMatchObject({ vorne: "RE5 war in den letzten vier Wochen bei ", zahl: "5 von 10", stufe: "schlecht" });
    expect(z.tage.map((t) => [t.zeit, t.wert, t.blass])).toEqual([["2026-12-14", 50, false], ["2026-12-15", null, false], ["2026-12-16", 61, true]]);
    expect(z.tage[0].href).toBe("/erkunden?von=2026-12-14&bis=2026-12-14&linie=RE5+%C2%B7+National+Express");
    expect(text(z.satz)).toBe("Im Schnitt kam sie 9,8 Minuten später als geplant. 3,0 von 100 Halten fielen aus.");
    expect(z.grundlage).toBe("An 2 von 3 Tagen wurden für die Linie tatsächliche Zeiten gemeldet. Tage mit weniger als 20 gemeldeten Halten sind blass: so wenige sagen wenig.");
    // Eine Stunde mit drei Halten sagt nichts
    expect(z.stunden[7]).toEqual({ anteil: 60.8 });
    expect(z.stunden[8]).toBeNull();
    expect(z.wochentage[0]).toMatchObject({ name: "Montag", wert: 50, stufe: "schlecht" });
    expect(z.wochentage[0].href).toContain("wochentag=Montag");
    expect(linieAuswerten(teilweise({ halte: 0, kacheln: [] }), L)).toEqual({ leer: true });
  });

  it("nennt drei Stunden am Stück und Wochentage nur bei einem Unterschied", () => {
    const stunden = Array.from({ length: 24 }, (_, h) => ({ anteil: h >= 16 && h < 19 ? 80 : 92 }));
    const tage = ["Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag"].map((name, i) => ({ name, wert: 90 - (i === 4 ? 6 : 0) + (i === 0 ? 3 : 0) }));
    expect(wannSatz(stunden, tage)).toBe("Am unpünktlichsten ist sie zwischen 16 und 19 Uhr, am pünktlichsten zwischen 0 und 3 Uhr. Freitags ist sie am unpünktlichsten, montags am pünktlichsten.");
    expect(wannSatz(Array(24).fill(null), [])).toBe("");
  });

  it("legt die Halte jeder Richtung in Folge und nennt, wo Verspätung dazukommt", () => {
    const v = { richtungen: [
      { ziel: "Koblenz Hbf", fahrten: 122, halte: [
        { bahnhof: "Wesel", mittel: 3, puenktlich: 87 }, { bahnhof: "Voerde", mittel: 4.6, puenktlich: 76 },
        { bahnhof: "Dinslaken", mittel: 3.9, puenktlich: 79 }, { bahnhof: "Duisburg Hbf", mittel: 7.4, puenktlich: 60 }, { bahnhof: "Klein", mittel: null, puenktlich: null }, { bahnhof: "Umleitung", mittel: 40, puenktlich: 10, mit_echtzeit: 2 },
      ] },
      { ziel: "Leer", fahrten: 1, halte: [{ bahnhof: "a", mittel: 1 }] },
    ] };
    const r = richtungen(teilweise(v));
    expect(r).toHaveLength(1);
    expect(r[0].halte.map((h) => [h.name, h.text])).toEqual([["Wesel", "+3,0 min"], ["Voerde", "+4,6 min"], ["Dinslaken", "+3,9 min"], ["Duisburg Hbf", "+7,4 min"], ["Klein", "keine Meldung"], ["Umleitung", "+40,0 min"]]);
    // Zwei Fahrten über eine Umleitung zählen nicht: grau, nicht im Satz, nicht im Maß der Balken
    expect(r[0].halte[5].stufe).toBeUndefined();
    expect(r[0].bis).toBe(7.4);
    expect(r[0].halte[3]).toMatchObject({ stufe: "schlecht", href: "/ort/Duisburg%20Hbf" });
    expect(text(r[0].satz)).toBe("Am meisten Verspätung kommt zwischen Dinslaken und Duisburg Hbf dazu (+3,5 min). Zwischen Voerde und Dinslaken holt sie 0,7 Minuten auf.");
  });
});
