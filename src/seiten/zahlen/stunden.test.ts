import { describe, expect, it } from "vitest";
import { WOCHE } from "./beispiel.ts";
import { beschrifteLinien, linien, satzStunden, tiefste } from "./stunden.ts";

const jetzt = new Date("2026-12-17T10:00:00Z");

describe("linien", () => {
  it("fasst Montag bis Donnerstag, Freitag und das Wochenende zusammen, gewogen mit den Halten", () => {
    const l = linien(WOCHE);
    expect(l.map((x) => [x.name, x.werte.length])).toEqual([["Montag bis Donnerstag", 24], ["Freitag", 24], ["Wochenende", 24]]);
    const zellen = WOCHE.filter((z) => z.stunde === 16 && z.wochentag <= 4);
    const erwartet = zellen.reduce((s, z) => s + z.puenktlich * z.halte, 0) / zellen.reduce((s, z) => s + z.halte, 0);
    expect(l[0].werte[16].anteil).toBeCloseTo(erwartet, 9);
    expect(l[1].werte[13]).toMatchObject({ stunde: 13, anteil: 83.29 });
  });

  it("lässt Stunden aus, die der Server nicht liefert", () => {
    const l = linien(WOCHE.filter((z) => !(z.wochentag === 5 && z.stunde === 3)));
    expect(l[1].werte.map((w) => w.stunde)).not.toContain(3);
  });
});

describe("tiefste", () => {
  it("übergeht schwach besetzte Stunden", () => {
    const linie = { werte: [{ stunde: 2, anteil: 50, halte: 10 }, { stunde: 8, anteil: 88, halte: 1000 }, { stunde: 16, anteil: 82, halte: 900 }] };
    expect(tiefste(linie)!.stunde).toBe(16);
  });
});

describe("satzStunden", () => {
  it("nennt die schlechteste Stunde werktags und den früheren Freitag", () => {
    expect(satzStunden(linien(WOCHE), "2026-10-18", "2026-12-16", jetzt)).toEqual({
      titel: "Werktags waren Bus und Bahn um 16 Uhr am unpünktlichsten, freitags schon um 13 Uhr",
      satz: "Vom 18. Oktober bis 16. Dezember waren montags bis donnerstags zwischen 16 und 17 Uhr nur 83 Prozent der Halte pünktlich, am Wochenende zur selben Zeit 93.",
    });
  });

  it("lässt den Freitag weg, wenn er nicht früher schlecht lief", () => {
    const ohne = WOCHE.map((z) => (z.wochentag === 5 && z.stunde >= 12 && z.stunde <= 15 ? { ...z, puenktlich: 95 } : z));
    expect(satzStunden(linien(ohne), "2026-10-18", "2026-12-16", jetzt)!.titel).toBe("Werktags waren Bus und Bahn um 16 Uhr am unpünktlichsten");
  });

  it("sagt über Freitage nichts, solange es erst einen gibt", () => {
    // 17. (Donnerstag) bis 24. Dezember: vier Tage Montag bis Donnerstag und mehr, ein Freitag, ein Wochenende
    const tage = Array.from({ length: 8 }, (_, i) => ({ tag: `2026-12-${17 + i}` }));
    const l = linien(WOCHE, tage);
    expect(l.map((x) => x.name)).toEqual(["Montag bis Donnerstag", "Wochenende"]);
    expect(satzStunden(l, "2026-12-17", "2026-12-24", jetzt)).toEqual({
      titel: "Werktags waren Bus und Bahn um 16 Uhr am unpünktlichsten",
      satz: "Vom 17. Dezember bis 24. Dezember waren montags bis donnerstags zwischen 16 und 17 Uhr nur 83 Prozent der Halte pünktlich, am Wochenende zur selben Zeit 93.",
    });
    expect(satzStunden(linien(WOCHE, []), "2026-12-17", "2026-12-24", jetzt)).toBe(null);
  });
});

describe("beschrifteLinien", () => {
  // Wie im Bild: 900 breit, 80 bis 100 Prozent auf 228 Pixel
  const x = (h: number) => 52 + (h / 23) * 840, y = (p: number) => 8 + ((100 - p) / 20) * 228;
  const rahmen = { links: 44, rechts: 900, oben: 0, unten: 236 };

  it("setzt jeden Namen dorthin, wo keine Linie ihn kreuzt, auch nicht die eigene zwischen zwei Stunden", () => {
    const l = linien(WOCHE);
    const namen = beschrifteLinien(l, x, y, rahmen);
    expect(namen.every(Boolean)).toBe(true);
    for (const n of namen) {
      const b = n!.name.length * 7.4;
      const kasten = { links: n!.tx - b / 2, rechts: n!.tx + b / 2, oben: n!.ty - 12, unten: n!.ty + 4 };
      for (const linie of l) {
        // Jede Linie zwischen ihren Stunden abtasten
        for (let i = 1; i < linie.werte.length; i++) {
          const a = linie.werte[i - 1], c = linie.werte[i];
          for (let s = 0; s <= 10; s++) {
            const px = x(a.stunde) + (x(c.stunde) - x(a.stunde)) * (s / 10);
            const py = y(a.anteil) + (y(c.anteil) - y(a.anteil)) * (s / 10);
            const drin = px > kasten.links && px < kasten.rechts && py > kasten.oben && py < kasten.unten;
            expect(drin, `${linie.name} kreuzt den Namen ${n!.name}`).toBe(false);
          }
        }
      }
    }
  });

  it("setzt die Namen nicht übereinander", () => {
    const namen = beschrifteLinien(linien(WOCHE), x, y, rahmen);
    for (let i = 0; i < namen.length; i++) {
      for (let j = i + 1; j < namen.length; j++) {
        const a = namen[i], b = namen[j];
        const breit = (a!.name.length + b!.name.length) * 7.4 / 2;
        expect(Math.abs(a!.tx - b!.tx) >= breit || Math.abs(a!.ty - b!.ty) >= 16).toBe(true);
      }
    }
  });
});
