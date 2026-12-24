import { describe, expect, it } from "vitest";
import { GATTUNGEN } from "./beispiel.ts";
import { beschrifte, rangkorrelation, raenge, satzVerkehrsmittel, verkehrsmittel } from "./verkehrsmittel.ts";
import { teilweise } from "../../lib/testhilfe.ts";
import type { Kasten } from "./stunden.ts";

describe("verkehrsmittel", () => {
  it("fasst die Gattungen zusammen und lässt Verkehrsmittel mit zu wenig Echtzeit weg", () => {
    const v = verkehrsmittel(teilweise(GATTUNGEN));
    expect(v.map((x) => x.name)).toEqual(["ICE", "Intercity und Eurocity", "andere Fernzüge", "Regionalexpress", "Regionalbahn", "S-Bahn", "U-Bahn", "Straßenbahn", "Bus"]);
    // Fähre (42 Prozent mit Echtzeit), Seilbahn (16) und Fernbus (12 Halte mit Echtzeit) fehlen
    const ic = v.find((x) => x.name === "Intercity und Eurocity");
    expect(ic).toMatchObject({ fahrten: 403, halte: 3093, echtzeit: 2323 });
    expect(ic!.anteil).toBeCloseTo((1394 * 63.7 + 929 * 73.6) / 2323, 6);
    expect(v.find((x) => x.name === "Regionalbahn")!.fahrten).toBe(15850 + 2527);
  });

  it("gibt ohne Gattungen eine leere Liste", () => {
    expect(verkehrsmittel()).toEqual([]);
    expect(verkehrsmittel([teilweise({ gattung: "ohne Zuordnung", fahrten: 9, halte: 9000, mit_echtzeit: 9000, puenktlichkeit: 90 })])).toEqual([]);
  });
});

describe("Rangkorrelation", () => {
  it("teilt gleichen Werten den mittleren Rang zu", () => {
    expect(raenge([30, 10, 20, 10])).toEqual([4, 1.5, 3, 1.5]);
  });

  it("ist 1 bei gleicher, -1 bei umgekehrter Reihenfolge", () => {
    expect(rangkorrelation([1, 10, 100, 1000], [60, 70, 80, 90])).toBeCloseTo(1);
    expect(rangkorrelation([1, 10, 100, 1000], [90, 80, 70, 60])).toBeCloseTo(-1);
    expect(rangkorrelation([1, 2], [1, 2])).toBe(null);
  });
});

describe("satzVerkehrsmittel", () => {
  const v = verkehrsmittel(teilweise(GATTUNGEN));

  it("sagt am 16. Dezember: wer oft fährt, fährt pünktlicher", () => {
    expect(satzVerkehrsmittel(v, "Gestern")).toEqual({
      titel: "Wer oft fährt, fährt pünktlicher",
      satz: "Gestern war die U-Bahn zu 93 Prozent pünktlich, Intercity und Eurocity nur zu 68.",
    });
  });

  it("sagt es andersherum oder nennt das pünktlichste, wenn die Daten es so zeigen", () => {
    const umgekehrt = v.map((x) => ({ ...x, anteil: 160 - x.anteil }));
    expect(satzVerkehrsmittel(umgekehrt, "Gestern")!.titel).toBe("Wer selten fährt, fährt pünktlicher");
    const durcheinander = v.map((x, i) => ({ ...x, anteil: [90, 70, 95, 80, 60, 85, 75, 92, 65][i] }));
    const s = satzVerkehrsmittel(durcheinander, "Am 3. Dezember");
    expect(s!.titel).toBe("Am pünktlichsten waren andere Fernzüge");
    expect(s!.satz).toBe("Am 3. Dezember waren andere Fernzüge zu 95 Prozent pünktlich, die Regionalbahn nur zu 60.");
  });

  it("sagt am laufenden Tag „bisher“ und schweigt bei weniger als drei Verkehrsmitteln", () => {
    expect(satzVerkehrsmittel(v, "Heute", { heute: true })!.satz).toMatch(/^Heute war bisher die U-Bahn zu 93 Prozent/);
    expect(satzVerkehrsmittel(v.slice(0, 2), "Gestern")).toBe(null);
  });
});

describe("beschrifte", () => {
  const kasten = (p: { name: string; anker: string; tx: number | null; ty: number | null }) => ({ x: p.anker === "start" ? p.tx! : p.tx! - p.name.length * 7.4, y: p.ty! - 12, b: p.name.length * 7.4, h: 16 });
  const ueber = (a: Kasten, b: Kasten) => a.x < b.x + b.b && b.x < a.x + a.b && a.y < b.y + b.h && b.y < a.y + a.h;

  it("legt die Namen der Verkehrsmittel vom 16. Dezember so, dass sie weder einander noch fremde Punkte überdecken", () => {
    const v = verkehrsmittel(teilweise(GATTUNGEN));
    const x = (p: number) => 88 + ((p - 60) / 40) * 450, y = (n: number) => 36 + (6 - Math.log10(n)) / 4 * 260;
    const lage = beschrifte(v.map((p) => ({ ...p, cx: x(p.anteil), cy: y(p.fahrten), r: 9 })), { links: 76, rechts: 560, oben: 0, unten: 300 });
    const kaesten = lage.map(kasten);
    for (let i = 0; i < lage.length; i++) {
      expect(kaesten[i].x).toBeGreaterThanOrEqual(76);
      expect(kaesten[i].x + kaesten[i].b).toBeLessThanOrEqual(560);
      for (let j = 0; j < lage.length; j++) {
        if (i === j) continue;
        expect(ueber(kaesten[i], kaesten[j]), `${lage[i].name} über ${lage[j].name}`).toBe(false);
        const punkt = { x: lage[j].cx - 9, y: lage[j].cy - 9, b: 18, h: 18 };
        expect(ueber(kaesten[i], punkt), `${lage[i].name} über dem Punkt von ${lage[j].name}`).toBe(false);
      }
    }
  });

  it("lässt einen Namen weg, wenn er nirgends frei steht, statt ihn über einen anderen zu legen", () => {
    // Acht Punkte an derselben Stelle: Um einen Punkt gibt es sechs Plätze, für zwei Namen bleibt keiner
    const p = Array.from({ length: 8 }, (_, i) => ({ name: `Linie ${i}`, cx: 200, cy: 100, r: 9, fahrten: 10 - i }));
    const lage = beschrifte(p, { links: 0, rechts: 400, oben: 0, unten: 200 });
    const gesetzt = lage.filter((l) => l.tx != null);
    const kaesten = gesetzt.map(kasten);
    for (let i = 0; i < kaesten.length; i++) for (let j = i + 1; j < kaesten.length; j++) expect(ueber(kaesten[i], kaesten[j])).toBe(false);
  });

  it("setzt zwei Namen am selben Punkt auf verschiedene Seiten", () => {
    const lage = beschrifte([{ name: "S-Bahn", fahrten: 2, cx: 300, cy: 100, r: 9 }, { name: "Regionalbahn", fahrten: 1, cx: 300, cy: 100, r: 9 }], { links: 0, rechts: 600, oben: 0, unten: 300 });
    expect(lage[0].anker).toBe("start");
    expect(ueber(kasten(lage[0]), kasten(lage[1]))).toBe(false);
  });

  it("weicht am rechten Rand nach links aus", () => {
    const [p] = beschrifte([{ name: "Bus", fahrten: 1, cx: 590, cy: 100, r: 9 }], { links: 0, rechts: 600, oben: 0, unten: 300 });
    expect(p.anker).toBe("end");
    expect(p.tx).toBeLessThan(590);
  });
});
