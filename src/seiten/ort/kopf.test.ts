import { describe, expect, it, onTestFinished, vi } from "vitest";
import { bahnhoefe, ersteStunde, kopf, ortsfrage, stunden, stundeInDeutschland, tafelHalt, tafelstunden } from "./kopf.ts";
import { teilweise, voll } from "../../lib/testhilfe.ts";
import type { Erkundet } from "../../lib/antworten.ts";

const nachts = new Date("2026-12-17T02:00:00Z"); // gestern ist der 16.

// Aus POST /erkunden/abfrage für Koblenz Hauptbahnhof am 16.12.2026, gekürzt
const KOBLENZ = {
  kacheln: [{ kennzahl: "puenktlichkeit", wert: 81.6 }, { kennzahl: "ausfall", wert: 0.3 }, { kennzahl: "mittel", wert: 3.1 }],
  halte: 2302, mit_echtzeit: 1177,
  verlauf: [
    { wert: "2026-12-16 03", kennzahl: 100, halte: 1, mit_echtzeit: 1 },
    { wert: "2026-12-16 07", kennzahl: 75, halte: 183, mit_echtzeit: 84 },
    { wert: "2026-12-16 08", kennzahl: 77.3, halte: 141, mit_echtzeit: 66 },
    { wert: "2026-12-16 23", kennzahl: null, halte: 1, mit_echtzeit: 0 },
  ],
  listen: [{ dimension: "gattung", eintraege: [{ wert: "Bus", halte: 1946 }, { wert: "RB", halte: 196 }, { wert: "ICE", halte: 9 }] }],
};
// Köln Hbf: fast alle Halte mit Echtzeit, nur Züge
const KOELN = {
  kacheln: [{ kennzahl: "puenktlichkeit", wert: 67.9 }, { kennzahl: "ausfall", wert: 2.4 }, { kennzahl: "mittel", wert: 4.2 }],
  halte: 1258, mit_echtzeit: 1232,
  listen: [{ dimension: "gattung", eintraege: [{ wert: "S-Bahn", halte: 467 }, { wert: "RE", halte: 274 }] }],
};
const BUSHALT = { ...KOELN, listen: [{ dimension: "gattung", eintraege: [{ wert: "Bus", halte: 417 }] }] };
const LEER = { kacheln: [{ kennzahl: "puenktlichkeit", wert: null }], halte: 0, mit_echtzeit: 0, verlauf: [], listen: [] };

type Teilantwort = Parameters<typeof teilweise<Erkundet>>[0];

describe("kopf", () => {
  it("fragt den Ort an genau einem Tag", () => {
    const f = ortsfrage("Köln Hbf", "2026-12-16");
    expect(f).toMatchObject({ von: "2026-12-16", bis: "2026-12-16", verlauf: true });
    expect(f.filter).toEqual([{ dimension: "bahnhof", operator: "ist", werte: ["Köln Hbf"] }]);
  });

  it("fragt eine Stadt mit ihren Bahnhöfen", () => {
    const f = ortsfrage("Köln", "2026-12-16", "gemeinde");
    expect(f.filter).toEqual([{ dimension: "gemeinde", operator: "ist", werte: ["Köln"] }]);
    expect(f.listen.map((l) => l.dimension)).toEqual(["gattung", "bahnhof"]);
    expect(ortsfrage("Köln Hbf", "2026-12-16").listen.map((l) => l.dimension)).toEqual(["gattung"]);
  });

  it("nimmt für die Tafel den gewünschten Bahnhof der Stadt, sonst den größten", () => {
    const d = { listen: [{ dimension: "bahnhof", eintraege: [{ wert: "Köln Messe/Deutz", halte: 900 }, { wert: "Köln Hbf", halte: 1258 }, { wert: "Köln West", halte: 0 }] }] };
    const liste = bahnhoefe(teilweise(d));
    expect(liste).toEqual(["Köln Hbf", "Köln Messe/Deutz"]);
    expect(tafelHalt(liste, "Köln Messe/Deutz")).toBe("Köln Messe/Deutz");
    expect(tafelHalt(liste, "Bonn Hbf")).toBe("Köln Hbf");
    expect(tafelHalt(liste, undefined)).toBe("Köln Hbf");
    expect(tafelHalt([], "x")).toBe("");
    expect(tafelHalt(["Köln Neumarkt", "Köln Hbf"], undefined)).toBe("Köln Hbf");
    expect(tafelHalt(["Bebra", "Bebra Bahnhofstraße"], undefined)).toBe("Bebra");
  });

  it("baut die Überschrift aus dem Anteil und dem Tag", () => {
    const k = voll(kopf(teilweise(KOBLENZ), "Koblenz Hauptbahnhof", "2026-12-16", nachts));
    expect(k.vorne + k.zahl + k.hinten).toBe("In Koblenz Hauptbahnhof waren Bus und Bahn gestern bei 8 von 10 Halten pünktlich.");
    expect(k.stufe).toBe("zaeh");
    expect(voll(kopf(teilweise(KOELN), "Köln Hbf", "2026-12-03", nachts)).vorne).toBe("In Köln Hbf waren Bus und Bahn am 3. Dezember bei ");
    expect(voll(kopf(teilweise(KOELN), "Köln Hbf", "2026-12-16", nachts)).zahl).toBe("7 von 10");
    expect(voll(kopf(teilweise({ ...KOELN, kacheln: [{ kennzahl: "puenktlichkeit", wert: 61 }] }), "x", "2026-12-16")).stufe).toBe("schlecht");
  });

  it("sagt Verspätung und Ausfälle in Alltagssprache und die Echtzeit nur als Grundlage", () => {
    const k = (d: Teilantwort) => voll(kopf(teilweise(d), "x", "2026-12-16", nachts));
    const text = (d: Teilantwort) => k(d).satz.map(([t]) => t).join("");
    expect(text(KOBLENZ)).toBe("Im Schnitt kamen sie 3,1 Minuten später als geplant.");
    expect(text(KOELN)).toBe("Im Schnitt kamen sie 4,2 Minuten später als geplant. 2,4 von 100 Halten fielen aus.");
    expect(text(KOELN)).not.toContain("Echtzeit");
    expect(text({ ...KOBLENZ, kacheln: [{ kennzahl: "puenktlichkeit", wert: 90 }, { kennzahl: "mittel", wert: -0.5 }] })).toBe("Im Schnitt kamen sie 0,5 Minuten früher als geplant.");
    expect(k(KOBLENZ).grundlage).toBe("Gezählt sind nur Halte, für die die tatsächliche Zeit gemeldet wurde.");
    expect(k(KOELN).grundlage).toBe("Gezählt sind nur Halte, für die die tatsächliche Zeit gemeldet wurde.");
  });

  it("weiß, ob am Ort Züge halten", () => {
    expect(voll(kopf(teilweise(KOBLENZ), "x", "2026-12-16")).bahn).toBe(true);
    expect(voll(kopf(teilweise(KOBLENZ), "x", "2026-12-16")).strasse).toBe(true);
    expect(voll(kopf(teilweise(KOELN), "x", "2026-12-16")).strasse).toBe(false);
    expect(voll(kopf(teilweise(BUSHALT), "x", "2026-12-16")).bahn).toBe(false);
  });

  it("meldet einen Tag ohne Halte als leer", () => {
    expect(kopf(teilweise(LEER), "x", "2026-12-16").leer).toBe(true);
    expect(kopf(undefined, "x", "2026-12-16").leer).toBe(true);
  });
});

describe("stunden", () => {
  it("liefert 24 Stunden, ohne Echtzeit leer", () => {
    const w = stunden(teilweise(KOBLENZ.verlauf), "2026-12-16");
    expect(w).toHaveLength(24);
    expect(w[0].leer).toBe(true);
    expect(w[23].leer).toBe(true); // ein Halt, aber ohne Echtzeit
    expect(w[7]).toEqual({ tag: "2026-12-16", stunde: 7, anteil: 75, halte: 183, leer: false, wenig: false });
  });

  it("legt die letzten 24 Stunden in die Reihenfolge der Zeit, über Mitternacht", () => {
    const verlauf = [
      { wert: "2026-12-17 01", kennzahl: 90, halte: 10, mit_echtzeit: 10 },
      { wert: "2026-12-16 23", kennzahl: 80, halte: 20, mit_echtzeit: 20 },
      { wert: "2026-12-17 00", kennzahl: 70, halte: 5, mit_echtzeit: 5 },
    ];
    const w = stunden(teilweise(verlauf));
    expect(w.map((x) => `${x.tag} ${x.stunde}`)).toEqual(["2026-12-16 23", "2026-12-17 0", "2026-12-17 1"]);
  });

  it("kennt eine Stunde mit wenigen Halten in der Nacht als zu wenig für eine Aussage", () => {
    const verlauf = [{ wert: "2026-12-16 01", kennzahl: 0, halte: 1, mit_echtzeit: 1 }, { wert: "2026-12-16 02", kennzahl: 48, halte: 81, mit_echtzeit: 81 }, { wert: "2026-12-16 08", kennzahl: 93, halte: 10000, mit_echtzeit: 9900 }];
    expect(stunden(teilweise(verlauf), "2026-12-16").filter((w) => w.wenig).map((w) => w.stunde)).toEqual([1, 2]);
    // An einem Dorfhalt sind acht Halte viel
    const dorf = [{ wert: "2026-12-16 08", kennzahl: 90, halte: 8, mit_echtzeit: 8 }, { wert: "2026-12-16 09", kennzahl: 50, halte: 4, mit_echtzeit: 4 }];
    expect(stunden(teilweise(dorf), "2026-12-16").some((w) => w.wenig)).toBe(false);
  });

  it("wählt heute aus den Stunden der Uhr, auch wenn die letzten noch nicht ausgewertet sind", () => {
    const jetzt = new Date("2026-12-24T19:22:00+01:00");
    // Der Server kennt erst 20 Uhr gestern bis 16 Uhr heute
    const verlauf = Array.from({ length: 21 }, (_, i) => ({ wert: `2026-12-${i < 4 ? 23 : 24} ${String((20 + i) % 24).padStart(2, "0")}`, kennzahl: 90, halte: 50, mit_echtzeit: 50 }));
    const w = stunden(teilweise(verlauf), "2026-12-24", tafelstunden(jetzt));
    expect(w).toHaveLength(24);
    expect([w[0], w[23]].map((x) => `${x.tag} ${x.stunde} ${x.leer}`)).toEqual(["2026-12-23 22 false", "2026-12-24 21 true"]);
    const ab = (stunde?: string) => { const i = ersteStunde({ stunde }, w, { heute: true, stundeJetzt: 19 }); return w.slice(i, i + 3).map((x) => x.stunde); };
    expect(ab()).toEqual([19, 20, 21]);
    expect(ab("19")).toEqual([19, 20, 21]);
    expect(ab("17")).toEqual([17, 18, 19]);
    expect(ab("21")).toEqual([19, 20, 21]);
  });

  it("zeigt in den letzten 24 Stunden die laufende Stunde auf der Tafel", () => {
    const tage = Array.from({ length: 24 }, (_, i) => ({ tag: i < 18 ? "2026-12-16" : "2026-12-17", stunde: (6 + i) % 24, halte: 10, anteil: 90, leer: false }));
    expect(ersteStunde({}, tage, { heute: true, stundeJetzt: 2 })).toBe(20); // 2, 3 und 4 Uhr heute
    expect(ersteStunde({ stunde: "7" }, tage, { heute: true, stundeJetzt: 5 })).toBe(1);
    expect(ersteStunde({ stunde: "4" }, tage, { heute: true, stundeJetzt: 5 })).toBe(21); // 4 Uhr ist die vorletzte Säule
  });

  it("sagt im Kopf, dass es um die letzten 24 Stunden geht", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-17T12:00:00+01:00")); // "heute" ist der 17.12.
    onTestFinished(() => { vi.useRealTimers(); });
    expect(voll(kopf(teilweise(KOELN), "Köln Hbf", "2026-12-17", nachts, { fenster: true })).vorne).toBe("In Köln Hbf waren Bus und Bahn in den letzten 24 Stunden bei ");
    expect(ortsfrage("Köln", "2026-12-17", "gemeinde", true)).toMatchObject({ stunden: 24, bis: "2026-12-17" });
  });
});

describe("ersteStunde", () => {
  // Köln Hbf am 16.12.: zäh von 9 bis 11 Uhr
  const KOELN_STUNDEN = [100, 80, 71.4, 88.9, 75.9, 96.4, 75.4, 70.6, 64.1, 57.6, 53.8, 53.8, 69.2, 73.1, 71.2, 72.1, 57.4, 62.3, 64.2, 77.8, 63.3, 69.1, 58.3, 69.6];
  const HALTE = [10, 10, 7, 9, 29, 57, 66, 71, 66, 67, 65, 66, 68, 68, 68, 69, 69, 69, 70, 64, 61, 58, 48, 23];
  const werte = stunden(teilweise(KOELN_STUNDEN.map((k, h) => ({ wert: `2026-12-16 ${String(h).padStart(2, "0")}`, kennzahl: k, halte: HALTE[h], mit_echtzeit: HALTE[h] }))), "2026-12-16");

  it("nimmt die Stunde aus der Adresse", () => {
    expect(ersteStunde({ stunde: "17" }, werte)).toBe(17);
    expect(ersteStunde({ stunde: "0" }, werte)).toBe(0);
  });

  it("nimmt sonst die drei zähesten Stunden mit Verkehr", () => {
    expect(ersteStunde({}, werte)).toBe(9);
    expect(ersteStunde({ stunde: "22" }, werte)).toBe(21);
    expect(ersteStunde({ stunde: "abends" }, werte)).toBe(9);
  });

  it("übergeht stille Nachtstunden, auch wenn sie unpünktlich waren", () => {
    const nacht = werte.map((w, h) => (h >= 1 && h <= 3 ? { ...w, anteil: 20 } : w));
    expect(ersteStunde({}, nacht)).toBe(9);
  });

  it("beginnt heute mit der laufenden Stunde", () => {
    expect(ersteStunde({}, werte, { heute: true, stundeJetzt: 15 })).toBe(15);
    expect(ersteStunde({}, werte, { heute: true, stundeJetzt: 23 })).toBe(21);
  });

  it("kennt die Stunde in Deutschland", () => {
    expect(stundeInDeutschland(new Date("2026-12-16T23:30:00Z"))).toBe(0);
    expect(stundeInDeutschland(new Date("2026-07-01T12:00:00Z"))).toBe(14);
  });
});
