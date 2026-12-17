import { describe, expect, it } from "vitest";
import { AUSGLEICH_MS, Bewegung, ortBei, sollFortschritt, vermesse, wegAnteil } from "./bewegung.js";

// Ein gerader Weg von x = 0 bis x = 1 je Abschnitt, damit der Ort direkt den Anteil zeigt
const weg = (x0) => { const punkte = Float64Array.from([x0, 0, x0 + 0.5, 0, x0 + 1, 0]); return { weg: punkte, laengen: vermesse(punkte) }; };
const MIN = 60000;
// Halt 4 ab 10:00, an Halt 5 um 10:04, dort 1 Minute Halt, an Halt 6 um 10:09
const T0 = Date.UTC(2026, 11, 17, 9, 0);
const abschnitte = (verspaetung = 0) => [
  { nr: 4, ab: T0 + verspaetung, an: T0 + 4 * MIN + verspaetung, ...weg(0) },
  { nr: 5, ab: T0 + 5 * MIN + verspaetung, an: T0 + 9 * MIN + verspaetung, ...weg(1) },
];

describe("wegAnteil", () => {
  it("fährt an, fährt und bremst, ohne je zurückzugehen", () => {
    expect(wegAnteil(0)).toBe(0);
    expect(wegAnteil(1)).toBe(1);
    expect(wegAnteil(0.5)).toBeCloseTo(0.5);
    let vorher = 0;
    for (let u = 0; u <= 1; u += 0.01) { expect(wegAnteil(u)).toBeGreaterThanOrEqual(vorher); vorher = wegAnteil(u); }
    // Am Anfang langsamer als gleichmäßig
    expect(wegAnteil(0.05)).toBeLessThan(0.05);
  });
});

describe("sollFortschritt", () => {
  it("steht vor der Abfahrt am ersten Halt", () => {
    expect(sollFortschritt(abschnitte(), T0 - MIN)).toBe(4);
  });
  it("ist zur halben Fahrzeit auf halbem Weg", () => {
    expect(sollFortschritt(abschnitte(), T0 + 2 * MIN)).toBeCloseTo(4.5);
  });
  it("wartet zwischen Ankunft und Abfahrt am Halt", () => {
    expect(sollFortschritt(abschnitte(), T0 + 4 * MIN + 30000)).toBe(5);
    expect(sollFortschritt(abschnitte(), T0 + 5 * MIN)).toBe(5);
  });
  it("rechnet mit der erwarteten Zeit: 3 Minuten später ist es 3 Minuten später auf halbem Weg", () => {
    expect(sollFortschritt(abschnitte(3 * MIN), T0 + 5 * MIN)).toBeCloseTo(4.5);
  });
  it("bleibt am letzten bekannten Halt, wenn danach nichts bekannt ist", () => {
    expect(sollFortschritt(abschnitte(), T0 + 30 * MIN)).toBe(6);
  });
});

describe("ortBei", () => {
  it("legt den Fortschritt auf den Weg des Abschnitts", () => {
    const a = abschnitte();
    expect(ortBei(a, 4.5)[0]).toBeCloseTo(0.5);
    expect(ortBei(a, 5.25)[0]).toBeCloseTo(1.25);
    expect(ortBei(a, 6)[0]).toBeCloseTo(2);
    expect(ortBei(a, 3)[0]).toBeCloseTo(0);
  });
  it("misst entlang der Linie, nicht nach Punkten", () => {
    // Drei Punkte, der zweite nah am ersten: die Hälfte der Länge liegt im langen Stück
    const punkte = Float64Array.from([0, 0, 0.1, 0, 1, 0]);
    const a = [{ nr: 0, ab: 0, an: 1, weg: punkte, laengen: vermesse(punkte) }];
    expect(ortBei(a, 0.5)[0]).toBeCloseTo(0.5);
  });
});

describe("Bewegung", () => {
  it("zeigt ohne neue Antwort die Lage nach Fahrplan", () => {
    const b = new Bewegung(), a = abschnitte();
    expect(b.zeige(a, T0 + 2 * MIN)).toBeCloseTo(4.5);
  });

  it("springt nicht, wenn eine neue Antwort das Fahrzeug weiter vorn sieht, und holt in kurzer Zeit auf", () => {
    const b = new Bewegung();
    const t = T0 + 2 * MIN;
    const vorher = b.zeige(abschnitte(), t); // 4,5
    // Neue Antwort: es fährt eine Minute früher als gedacht, soll also weiter vorn sein
    const neu = abschnitte(-MIN);
    b.neueAntwort(neu, t);
    const gleich = b.zeige(neu, t + 16);
    expect(Math.abs(gleich - vorher)).toBeLessThan(0.01); // kein Sprung im nächsten Bild
    expect(b.zeige(neu, t + AUSGLEICH_MS + 16)).toBeCloseTo(sollFortschritt(neu, t + AUSGLEICH_MS + 16), 5);
  });

  it("fährt nie rückwärts: liegt die neue Lage zurück, wartet es, bis die Fahrt es einholt", () => {
    const b = new Bewegung();
    const t = T0 + 2 * MIN;
    const vorher = b.zeige(abschnitte(), t);
    // Neue Antwort: 2 Minuten Verspätung, das Fahrzeug war in Wahrheit noch nicht so weit
    const neu = abschnitte(2 * MIN);
    b.neueAntwort(neu, t);
    let zuletzt = vorher;
    for (let dt = 16; dt < 4 * MIN; dt += 500) {
      const jetzt = b.zeige(neu, t + dt);
      expect(jetzt).toBeGreaterThanOrEqual(zuletzt);
      zuletzt = jetzt;
    }
    // Nach dem Einholen folgt es wieder der Fahrt
    expect(b.zeige(neu, t + 4 * MIN)).toBeCloseTo(sollFortschritt(neu, t + 4 * MIN), 5);
  });

  it("gleitet über den Halt hinweg, wenn die neue Antwort schon den nächsten Abschnitt nennt", () => {
    const b = new Bewegung();
    const t = T0 + 3 * MIN;
    const vorher = b.zeige(abschnitte(), t); // kurz vor Halt 5
    const neu = abschnitte(-3 * MIN); // es war schon 3 Minuten früher unterwegs: jetzt im Abschnitt ab Halt 5
    b.neueAntwort(neu, t);
    const mitte = b.zeige(neu, t + AUSGLEICH_MS / 2);
    expect(mitte).toBeGreaterThan(vorher);
    expect(mitte).toBeLessThan(sollFortschritt(neu, t + AUSGLEICH_MS / 2));
  });

  it("steht nach langer Pause (Tab im Hintergrund) sofort an der richtigen Stelle", () => {
    const b = new Bewegung();
    b.zeige(abschnitte(), T0);
    const neu = abschnitte();
    b.neueAntwort(neu, T0 + 6 * MIN);
    expect(b.zeige(neu, T0 + 6 * MIN)).toBeCloseTo(sollFortschritt(neu, T0 + 6 * MIN), 5);
  });

  it("gleitet bei weniger Bewegung nicht, sondern steht gleich an der neuen Stelle, und fährt trotzdem nicht zurück", () => {
    const b = new Bewegung();
    const t = T0 + 2 * MIN;
    b.zeige(abschnitte(), t, false);
    const neu = abschnitte(-MIN);
    b.neueAntwort(neu, t);
    expect(b.zeige(neu, t + 16, false)).toBeCloseTo(sollFortschritt(neu, t + 16), 5);
  });
});
