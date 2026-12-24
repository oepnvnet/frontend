import { describe, expect, it } from "vitest";
import { GATTUNGEN, STRECKE } from "./beispiel.ts";
import { BILD, MASSE, drittelBild, laengen, mitStrecke, punktbild, satzVerkehrsmittel, verkehrsmittel, massAus } from "./verkehrsmittel.ts";
import { teilweise } from "../../lib/testhilfe.ts";
import type { Kasten } from "./stunden.ts";
import type { Massname } from "./verkehrsmittel.ts";

const v = verkehrsmittel(STRECKE.gattungen);
const g = (name: string) => STRECKE.gattungen.find((x) => x.gattung === name);

describe("Strecke je Verkehrsmittel", () => {
  it("fasst Kilometer, Abstand und Tempo über die Kilometer der Gattungen zusammen", () => {
    const ic = v.find((x) => x.name === "Intercity und Eurocity");
    const [a, b] = [g("IC"), g("EC")];
    expect(ic!.kmFahrt).toBeCloseTo((a!.km_geplant + b!.km_geplant) / (a!.fahrten_mit_strecke + b!.fahrten_mit_strecke), 6);
    expect(ic!.abstand).toBeCloseTo((a!.km_geplant + b!.km_geplant) / (a!.km_geplant / a!.halt_abstand_km + b!.km_geplant / b!.halt_abstand_km), 6);
    expect(ic!.tempo).toBeCloseTo((a!.km_geplant + b!.km_geplant) / (a!.km_geplant / a!.tempo_kmh + b!.km_geplant / b!.tempo_kmh), 6);
    expect(v.find((x) => x.name === "ICE")!.kmFahrt).toBeCloseTo(386039.1 / 713, 6);
  });

  it("bietet die Strecke nur an, wenn der Server sie für alle Verkehrsmittel kennt", () => {
    expect(mitStrecke(v)).toBe(true);
    const ohne = verkehrsmittel(teilweise(GATTUNGEN));
    expect(mitStrecke(ohne)).toBe(false);
    expect(ohne[0].kmFahrt).toBe(null);
    // Ohne Strecke sagt jede Wahl dasselbe wie die Fahrten, statt Zahlen zu erfinden
    expect(satzVerkehrsmittel(ohne, "Gestern", { mass: "tempo" })).toEqual(satzVerkehrsmittel(ohne, "Gestern"));
  });
});

describe("Überschrift und Satz je Maß", () => {
  it("sagt am 16. Dezember, dass weite, selten haltende und schnelle Fahrten öfter zu spät sind", () => {
    expect(satzVerkehrsmittel(v, "Gestern", { mass: "strecke" })).toEqual({
      titel: "Je weiter die Fahrt, desto öfter zu spät",
      satz: "Gestern ging eine Fahrt mit dem ICE im Schnitt 541 Kilometer weit, mit der Straßenbahn 11 Kilometer. "
        + "Der ICE war zu 68 Prozent pünktlich, die Straßenbahn zu 93.",
    });
    expect(satzVerkehrsmittel(v, "Gestern", { mass: "abstand" })).toEqual({
      titel: "Wer selten hält, ist öfter zu spät",
      satz: "Gestern hielt der ICE im Schnitt alle 59 Kilometer, die Straßenbahn alle 500 Meter. "
        + "Der ICE war zu 68 Prozent pünktlich, die Straßenbahn zu 93.",
    });
    expect(satzVerkehrsmittel(v, "Heute", { mass: "tempo", heute: true })).toEqual({
      titel: "Je schneller, desto öfter zu spät",
      satz: "Heute kam der ICE laut Fahrplan samt Halten auf 116 km/h, die Straßenbahn auf 20. "
        + "Der ICE war bisher zu 68 Prozent pünktlich, die Straßenbahn zu 93.",
    });
  });

  it("sagt es andersherum oder dass das Maß wenig sagt, wenn die Daten es so zeigen", () => {
    const umgekehrt = v.map((x) => ({ ...x, anteil: 160 - x.anteil }));
    expect(satzVerkehrsmittel(umgekehrt, "Gestern", { mass: "strecke" })!.titel).toBe("Je weiter die Fahrt, desto pünktlicher");
    const durcheinander = v.map((x, i) => ({ ...x, anteil: [90, 70, 95, 80, 60, 85, 75, 92, 65][i] }));
    expect(satzVerkehrsmittel(durcheinander, "Gestern", { mass: "tempo" })!.titel).toBe("Wie schnell gefahren wird, sagt wenig über die Pünktlichkeit");
  });
});

describe("Je länger die Fahrt, desto später?", () => {
  it("antwortet mit Ja und den Stufen vom 16. Dezember", () => {
    const l = laengen(STRECKE.laengen_stufen, "Gestern");
    expect(l!.titel).toBe("Je länger die Fahrt, desto später?");
    expect(l!.satz).toBe("Ja. Gestern waren auf Fahrten unter 5 Kilometern 95 Prozent der Halte pünktlich, auf Fahrten ab "
      + "150 Kilometern 74.");
    expect(l!.zeilen.map((z) => z.name)).toEqual(["unter 5 km", "5 bis 20 km", "20 bis 50 km", "50 bis 150 km", "ab 150 km"]);
    expect(l!.zeilen.map((z) => z.wert)).toEqual([95.4, 92.2, 89.6, 82.7, 74.4]);
  });

  it("sagt Kaum oder Nein, wenn lange Fahrten nicht später sind, und schweigt ohne Stufen", () => {
    const gleich = STRECKE.laengen_stufen.map((s) => ({ ...s, puenktlichkeit: 90 }));
    expect(laengen(gleich, "Gestern")!.satz).toMatch(/^Kaum\. /);
    const umgekehrt = STRECKE.laengen_stufen.map((s) => ({ ...s, puenktlichkeit: 170 - s.puenktlichkeit }));
    expect(laengen(umgekehrt, "Gestern")!.satz).toMatch(/^Nein, eher umgekehrt\. /);
    expect(laengen([], "Gestern")).toBe(null);
    expect(laengen(undefined, "Gestern")).toBe(null);
  });
});

describe("Anfang, Mitte und Ende der Fahrt", () => {
  it("sagt am 16. Dezember, dass die Verspätung am Ende der Fahrt am größten ist", () => {
    expect(drittelBild(teilweise(STRECKE.drittel), "Gestern")).toEqual({
      titel: "Am Ende der Fahrt ist die Verspätung am größten",
      satz: "Gestern waren Bus und Bahn im ersten Drittel einer Fahrt bei 95 Prozent der Halte pünktlich, im letzten bei 88.",
      zeilen: [{ name: "Anfang", wert: 94.5 }, { name: "Mitte", wert: 91.1 }, { name: "Ende", wert: 88.1 }],
    });
  });

  it("nennt das schlechteste Drittel, sagt „fast gleich“ ohne deutlichen Unterschied und schweigt, wenn eins fehlt", () => {
    const mit = (a: number, m: number, e: number) => STRECKE.drittel.map((x, i) => ({ ...x, puenktlichkeit: [a, m, e][i] }));
    expect(drittelBild(teilweise(mit(85, 92, 93)), "Gestern")!.titel).toBe("Am Anfang der Fahrt ist die Verspätung am größten");
    expect(drittelBild(teilweise(mit(93, 88, 92)), "Gestern")!.titel).toBe("In der Mitte der Fahrt ist die Verspätung am größten");
    expect(drittelBild(teilweise(mit(92, 91, 90)), "Gestern")!.titel).toBe("Vom Anfang bis zum Ende der Fahrt bleibt die Pünktlichkeit fast gleich");
    expect(drittelBild(teilweise(mit(92, 91, 90)), "Heute", { heute: true })!.satz).toMatch(/^Heute waren Bus und Bahn bisher /);
    expect(drittelBild(teilweise(STRECKE.drittel.slice(0, 2)), "Gestern")).toBe(null);
    expect(drittelBild(undefined, "Gestern")).toBe(null);
  });
});

describe("Namen im Punktbild", () => {
  type Punkt = ReturnType<typeof punktbild>["lage"][number];
  const kasten = (p: Punkt) => ({ x: p.tx! - { start: 0, middle: 0.5, end: 1 }[p.anker] * p.name.length * 7.4, y: p.ty! - 12, b: p.name.length * 7.4, h: 16 });
  const ueber = (a: Kasten, b: Kasten) => a.x < b.x + b.b && b.x < a.x + a.b && a.y < b.y + b.h && b.y < a.y + a.h;
  const entlang = (s: NonNullable<Punkt["strich"]>) => Array.from({ length: 33 }, (_, i) => ({ x: s.x1 + ((s.x2 - s.x1) * i) / 32, y: s.y1 + ((s.y2 - s.y1) * i) / 32 }));

  for (const mass of Object.keys(MASSE) as Massname[]) {
    for (const B of [560, 328]) {
      it(`gibt jedem Punkt seinen Namen, eindeutig zugeordnet (${MASSE[mass].wahl}, ${B} px)`, () => {
        const { lage, H } = punktbild(v, mass, B);
        for (const p of lage) {
          expect(p.tx, `${p.name} hat keinen Platz`).not.toBe(null);
          const k = kasten(p);
          expect(k.x).toBeGreaterThanOrEqual(BILD.L);
          expect(k.x + k.b).toBeLessThanOrEqual(B);
          expect(k.y + k.h).toBeLessThanOrEqual(H - BILD.U + 4);
          if (p.strich) {
            // Der Strich beginnt am eigenen Punkt, endet am Namen und kreuzt keinen fremden Punkt, der ihn nicht überdeckt
            expect(Math.hypot(p.strich.x1 - p.cx, p.strich.y1 - p.cy)).toBeLessThanOrEqual(p.r + 1.5);
            expect(p.anker === "middle" ? Math.abs(p.strich.x2 - (k.x + k.b / 2)) : Math.abs(p.strich.y2 - (k.y + k.h / 2))).toBeLessThan(1);
            for (const o of lage) if (o !== p && Math.hypot(o.cx - p.cx, o.cy - p.cy) > p.r + o.r) for (const q of entlang(p.strich)) expect(Math.hypot(q.x - o.cx, q.y - o.cy), `Strich von ${p.name} über ${o.name}`).toBeGreaterThan(o.r);
          } else {
            // Ohne Strich steht der Name auf Höhe seines Punkts direkt daneben
            expect(Math.abs(k.y + k.h / 2 - p.cy), `${p.name} nicht auf Höhe seines Punkts`).toBeLessThan(1);
            const luecke = p.anker === "start" ? k.x - (p.cx + p.r) : p.cx - p.r - (k.x + k.b);
            expect(luecke).toBeLessThanOrEqual(8);
          }
          for (const o of lage) {
            if (o === p) continue;
            expect(ueber(k, kasten(o)), `${p.name} über ${o.name}`).toBe(false);
            expect(ueber(k, { x: o.cx - o.r, y: o.cy - o.r, b: 2 * o.r, h: 2 * o.r }), `${p.name} über dem Punkt von ${o.name}`).toBe(false);
          }
        }
      });
    }
  }
});

it("nimmt aus der Adresse nur bekannte Maße, sonst die Fahrten", () => {
  expect(massAus("tempo")).toBe("tempo");
  expect(massAus(undefined)).toBe("fahrten");
  expect(massAus("constructor")).toBe("fahrten"); // hat jedes Objekt geerbt
});
