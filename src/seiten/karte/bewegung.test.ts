import { describe, expect, it } from "vitest";
import { AUSGLEICH_MS, BESCHLEUNIGUNG, UEBERGANG_M, Bewegung, STUETZEN, fahrprofil, ortBei, profilAnteil, sollFortschritt, vermesse, wegAnteil } from "./bewegung.ts";
import { teilweise } from "../../lib/testhilfe.ts";

// Ein gerader Weg von x = 0 bis x = 1 je Abschnitt, damit der Ort direkt den Anteil zeigt
const weg = (x0: number) => { const punkte = Float64Array.from([x0, 0, x0 + 0.5, 0, x0 + 1, 0]); return { weg: punkte, laengen: vermesse(punkte) }; };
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
    expect(Math.abs(gleich! - vorher!)).toBeLessThan(0.01); // kein Sprung im nächsten Bild
    expect(b.zeige(neu, t + AUSGLEICH_MS + 16)).toBeCloseTo(sollFortschritt(neu, t + AUSGLEICH_MS + 16)!, 5);
  });

  it("fährt nie rückwärts: liegt die neue Lage zurück, wartet es, bis die Fahrt es einholt", () => {
    const b = new Bewegung();
    const t = T0 + 2 * MIN;
    const vorher = b.zeige(abschnitte(), t);
    // Neue Antwort: 2 Minuten Verspätung, das Fahrzeug war in Wahrheit noch nicht so weit
    const neu = abschnitte(2 * MIN);
    b.neueAntwort(neu, t);
    let zuletzt = vorher!;
    for (let dt = 16; dt < 4 * MIN; dt += 500) {
      const jetzt = b.zeige(neu, t + dt)!;
      expect(jetzt).toBeGreaterThanOrEqual(zuletzt);
      zuletzt = jetzt;
    }
    // Nach dem Einholen folgt es wieder der Fahrt
    expect(b.zeige(neu, t + 4 * MIN)).toBeCloseTo(sollFortschritt(neu, t + 4 * MIN)!, 5);
  });

  it("gleitet über den Halt hinweg, wenn die neue Antwort schon den nächsten Abschnitt nennt", () => {
    const b = new Bewegung();
    const t = T0 + 3 * MIN;
    const vorher = b.zeige(abschnitte(), t); // kurz vor Halt 5
    const neu = abschnitte(-3 * MIN); // es war schon 3 Minuten früher unterwegs: jetzt im Abschnitt ab Halt 5
    b.neueAntwort(neu, t);
    const mitte = b.zeige(neu, t + AUSGLEICH_MS / 2);
    expect(mitte).toBeGreaterThan(vorher!);
    expect(mitte).toBeLessThan(sollFortschritt(neu, t + AUSGLEICH_MS / 2)!);
  });

  it("steht nach langer Pause (Tab im Hintergrund) sofort an der richtigen Stelle", () => {
    const b = new Bewegung();
    b.zeige(abschnitte(), T0);
    const neu = abschnitte();
    b.neueAntwort(neu, T0 + 6 * MIN);
    expect(b.zeige(neu, T0 + 6 * MIN)).toBeCloseTo(sollFortschritt(neu, T0 + 6 * MIN)!, 5);
  });

  it("gleitet bei weniger Bewegung nicht, sondern steht gleich an der neuen Stelle, und fährt trotzdem nicht zurück", () => {
    const b = new Bewegung();
    const t = T0 + 2 * MIN;
    b.zeige(abschnitte(), t, false);
    const neu = abschnitte(-MIN);
    b.neueAntwort(neu, t);
    expect(b.zeige(neu, t + 16, false)).toBeCloseTo(sollFortschritt(neu, t + 16)!, 5);
  });
});

// Zeitanteil, bei dem die Tabelle den Weganteil d erreicht
const zeitBei = (tabelle: ArrayLike<number>, d: number) => { for (let k = 1; k <= STUETZEN; k++) if (tabelle[k] >= d) return (k - 1 + (d - tabelle[k - 1]) / (tabelle[k] - tabelle[k - 1])) / STUETZEN; return 1; };
// Höchste Geschwindigkeit (m/s) zwischen zwei Stützstellen in einem Bereich des Wegs, bei der Fahrzeit sekunden
type Profil = NonNullable<ReturnType<typeof fahrprofil>>;
const hoechst = (p: Profil, sekunden: number, von = 0, bis = 1) => {
  let v = 0;
  for (let k = 0; k < STUETZEN; k++) {
    const d0 = p.tabelle[k], d1 = p.tabelle[k + 1];
    if (d0 >= von && d1 <= bis) v = Math.max(v, ((d1 - d0) * p.meter) / (sekunden / STUETZEN));
  }
  return v;
};

describe("fahrprofil", () => {
  it("beginnt bei 0, endet bei 1 und fällt nie", () => {
    for (const tempo of [[1000, 50], [300, 30, 2000, 100, 150, 30], [5, 50], [80000, 160, 2000, 60]]) {
      const p = fahrprofil(tempo, BESCHLEUNIGUNG.bus);
      expect(p!.tabelle[0]).toBe(0);
      expect(p!.tabelle[STUETZEN]).toBe(1);
      for (let k = 1; k <= STUETZEN; k++) expect(p!.tabelle[k]).toBeGreaterThanOrEqual(p!.tabelle[k - 1]);
      expect(profilAnteil(p!.tabelle, 0)).toBe(0);
      expect(profilAnteil(p!.tabelle, 1)).toBe(1);
    }
  });

  it("bleibt in der Tempo-30-Zone länger, als ihr Anteil am Weg ist", () => {
    // 1 km Tempo 30, dann 1 km Tempo 100: ohne Tempo wäre die Hälfte der Zeit die Hälfte des Wegs
    const p = fahrprofil([1000, 30, 1000, 100], BESCHLEUNIGUNG.bus);
    const u = zeitBei(p!.tabelle, 0.5);
    expect(u).toBeGreaterThan(0.6);
    // Und umgekehrt: 100 vor 30
    expect(zeitBei(fahrprofil([1000, 100, 1000, 30], BESCHLEUNIGUNG.bus)!.tabelle, 0.5)).toBeLessThan(0.4);
    // Fahrzeit: 1 km mit 30 km/h sind 120 s, 1 km mit 100 km/h 36 s, dazu Anfahren und Bremsen
    expect(p!.sekunden).toBeGreaterThan(156);
    expect(p!.sekunden).toBeLessThan(200);
  });

  it("fährt nie schneller als das Tempo, außer so viel, wie der Fahrplan es verlangt", () => {
    const tempo = [1000, 30, 1000, 100];
    const p = fahrprofil(tempo, BESCHLEUNIGUNG.bus);
    // Mit der eigenen Fahrzeit: höchstens 30 bzw. 100 km/h (etwas Spiel für die Stützstellen)
    expect(hoechst(p!, p!.sekunden, 0, 0.49) * 3.6).toBeLessThanOrEqual(30 * 1.02);
    expect(hoechst(p!, p!.sekunden) * 3.6).toBeLessThanOrEqual(100 * 1.02);
    // Verlangt der Fahrplan nur drei Viertel der Zeit, fährt es überall ein Drittel schneller, nicht mehr
    const knapp = p!.sekunden * 0.75;
    expect(hoechst(p!, knapp, 0, 0.49) * 3.6).toBeLessThanOrEqual((30 / 0.75) * 1.02);
  });

  it("fährt am Halt an und bremst zum nächsten, mit der Beschleunigung der Klasse", () => {
    const p = fahrprofil([2000, 100], BESCHLEUNIGUNG.zug);
    // Nach 20 s mit 0,45 m/s²: 90 m von 2 km
    const u = 20 / p!.sekunden;
    expect(profilAnteil(p!.tabelle, u) * 2000).toBeCloseTo(90, -1);
    expect((1 - profilAnteil(p!.tabelle, 1 - u)) * 2000).toBeCloseTo(90, -1);
    // Ein Bus beschleunigt schneller als ein Zug und ist nach derselben Zeit weiter
    const bus = fahrprofil([2000, 100], BESCHLEUNIGUNG.bus);
    expect(profilAnteil(bus!.tabelle, 20 / bus!.sekunden)).toBeGreaterThan(profilAnteil(p!.tabelle, u));
  });

  it("gibt ohne Tempo nichts zurück", () => {
    expect(fahrprofil(null)).toBe(null);
    expect(fahrprofil([])).toBe(null);
    expect(fahrprofil([100])).toBe(null);
    expect(fahrprofil([100, 0])).toBe(null);
    expect(fahrprofil([0, 50])).toBe(null);
  });

  it("bewegt einen Abschnitt ohne Tempo wie bisher, einen mit Tempo nach der Tabelle", () => {
    const ohne = abschnitte();
    for (let t = T0; t <= T0 + 4 * MIN; t += 7000) expect(sollFortschritt(ohne, t)).toBeCloseTo(4 + wegAnteil((t - T0) / (4 * MIN)), 9);
    const p = fahrprofil([1000, 30, 1000, 100], BESCHLEUNIGUNG.bus);
    const mit = abschnitte().map((a) => ({ ...a, profil: p!.tabelle }));
    expect(sollFortschritt(mit, T0 + 2 * MIN)).toBeCloseTo(4 + profilAnteil(p!.tabelle, 0.5), 9);
    expect(sollFortschritt(mit, T0 + 2 * MIN)).toBeLessThan(4.45);
  });
});
describe("Übergang am Halt", () => {
  // Zwei Wege in Hamburg (Mercator), je rund 400 m; der zweite beginnt 8 m neben dem Ende des ersten
  const y = 0.3205, m = 40075016.686 / Math.cosh(Math.PI * (1 - 2 * y)); // Meter je Einheit
  const gerade = (x0: number, y0: number, meter: number) => { const punkte = Float64Array.from([x0, y0, x0 + meter / m, y0]); return { weg: punkte, laengen: vermesse(punkte) }; };
  const a = { nr: 0, ab: 0, an: 60000, ...gerade(0.5, y, 400) };
  const b = { nr: 1, ab: 90000, an: 150000, ...gerade(0.5 + 400 / m, y + 8 / m, 400) };
  const abstandM = (p: number[], q: number[]) => Math.hypot(p[0] - q[0], p[1] - q[1]) * m;

  it("springt nicht: am Halt steht es am Ende des ersten Wegs und gleitet dann in den zweiten", () => {
    const ende = [...ortBei([a, b], 1 - 1e-9)];
    const amHalt = [...ortBei([a, b], 1)];
    expect(abstandM(ende, amHalt)).toBeLessThan(0.01);
    // In kleinen Schritten nie mehr als einen Meter auf einmal
    let vor = amHalt;
    for (let s = 1; s <= 1.2; s += 0.0025) {
      const p = [...ortBei([a, b], s)];
      expect(abstandM(vor, p)).toBeLessThan(1.5);
      vor = p;
    }
    // Nach dem Übergang auf dem zweiten Weg
    const spaeter = [...ortBei([a, b], 1 + (UEBERGANG_M + 5) / 400)];
    expect(Math.abs(spaeter[1] - b.weg[1]) * m).toBeLessThan(0.01);
  });

  it("lässt Wege, die sich treffen, unverändert", () => {
    const c = { nr: 1, ab: 90000, an: 150000, ...gerade(0.5 + 400 / m, y, 400) };
    expect(ortBei([a, c], 1.05)[0]).toBeCloseTo(c.weg[0] + 0.05 * 400 / m, 12);
  });
});
describe("Zeit laut Fahrplan", () => {
  // Bus 218 U Fuhlsbüttel → Preetzer Straße (Hamburg, Streckendatei Fassung 3): biegt bei 363 m mit 14 km/h ab
  const BUS218 = [25, 30, 44, 14, 294, 30, 14, 14, 12, 50, 8, 37, 156, 50, 38, 32, 24, 50, 14, 23, 158, 50];
  const kmhIm = (p: Profil, sekunden: number, von: number, bis: number) => {
    // höchste Geschwindigkeit zwischen zwei Stellen des Wegs (Meter), aus der Tabelle bei dieser Fahrzeit
    let v = 0;
    for (let k = 0; k < STUETZEN; k++) {
      const d0 = p.tabelle[k] * p.meter, d1 = p.tabelle[k + 1] * p.meter;
      if (d1 > von && d0 < bis) v = Math.max(v, ((d1 - d0) / (sekunden / STUETZEN)) * 3.6);
    }
    return v;
  };

  it("biegt auch mit viel Zeit mit 14 bis 17 km/h ab und fährt dafür auf den geraden Stücken langsamer", () => {
    const eigen = fahrprofil(BUS218, BESCHLEUNIGUNG.bus);
    expect(eigen!.sekunden).toBeLessThan(150); // der Fahrplan gibt 180 s, also bleibt Zeit
    const p = fahrprofil(BUS218, BESCHLEUNIGUNG.bus, 180);
    const ecke = kmhIm(p!, 180, 366, 374);
    expect(ecke).toBeGreaterThan(13.5);
    expect(ecke).toBeLessThan(17);
    // Auf der Geraden mit Tempo 50 (527 bis 683 m) bleibt es unter 50, aber schneller als an der Ecke
    const gerade = kmhIm(p!, 180, 540, 670);
    expect(gerade).toBeLessThan(45);
    expect(gerade).toBeGreaterThan(ecke);
    expect(p!.deckel * 3.6).toBeCloseTo(gerade, 0);
  });

  it("nimmt in der Bewegung die Fahrzeit des Abschnitts", () => {
    const a = [{ nr: 0, ab: 0, an: 180000, wegDaten: { tempo: BUS218 }, klasse: "bus", ...weg(0) }];
    const p = fahrprofil(BUS218, BESCHLEUNIGUNG.bus, 180);
    expect(sollFortschritt(teilweise(a), 90000)).toBeCloseTo(profilAnteil(p!.tabelle, 0.5), 6);
  });

  it("füllt die Zeit genau und fällt nie", () => {
    for (const s of [150, 180, 240, 600]) {
      const p = fahrprofil(BUS218, BESCHLEUNIGUNG.bus, s);
      expect(Math.abs(p!.gesamt - s) / s).toBeLessThan(0.002);
      expect(p!.tabelle[0]).toBe(0);
      expect(p!.tabelle[STUETZEN]).toBe(1);
      for (let k = 1; k <= STUETZEN; k++) expect(p!.tabelle[k]).toBeGreaterThanOrEqual(p!.tabelle[k - 1]);
    }
  });

  it("wird bei sehr viel Zeit überall langsam, auch in der Kurve", () => {
    const p = fahrprofil(BUS218, BESCHLEUNIGUNG.bus, 900);
    expect(kmhIm(p!, 900, 366, 374)).toBeLessThan(5);
  });

  it("fährt bei zu wenig Zeit überall im selben Verhältnis schneller", () => {
    const eigen = fahrprofil(BUS218, BESCHLEUNIGUNG.bus);
    const knapp = fahrprofil(BUS218, BESCHLEUNIGUNG.bus, Math.floor(eigen!.sekunden * 0.8));
    expect(knapp!.deckel).toBe(Infinity);
    expect(Array.from(knapp!.tabelle)).toEqual(Array.from(eigen!.tabelle));
  });
});