import { describe, expect, it } from "vitest";
import { gleisBild, gleisPasst, gleisSatz, grundlageSatz, kartenLegende, kartenOrte, kopfsatz, listenCsv, listenFrage, listenZeilen, nebensatz, tageVerlauf, wertZiel } from "./erkunden.ts";
import { teilweise } from "../../lib/testhilfe.ts";

// Aus POST /erkunden/abfrage, ICE vom 10. bis 16.12.2026, gekürzt
const ICE = { halte: 44150, kacheln: [{ kennzahl: "puenktlichkeit", wert: 66.7 }, { kennzahl: "mittel", wert: 8.5 }, { kennzahl: "ausfall", wert: 2.2 }, { kennzahl: "halte", wert: 44150 }, { kennzahl: "echtzeitanteil", wert: 98.7 }] };
const text = (teile: [string, ...unknown[]][]) => teile.map(([t]) => t).join("");

describe("Erkunden", () => {
  it("sagt die gewählte Kennzahl in der Überschrift", () => {
    const k = kopfsatz(teilweise(ICE), "puenktlichkeit", 5, "Heute");
    expect(k!.vorne + k!.zahl + k!.hinten).toBe("Heute waren Bus und Bahn bei 67 von 100 Halten pünktlich.");
    const t = kopfsatz(teilweise(ICE), "puenktlichkeit", 2, "ICE: gestern");
    expect(t!.vorne + t!.zahl + t!.hinten).toBe("ICE: gestern waren Bus und Bahn bei 67 von 100 Halten höchstens 2 Minuten zu spät.");
    expect(k!.stufe).toBe("schlecht");
    const m = kopfsatz(teilweise(ICE), "mittel", 5);
    expect(m!.vorne + m!.zahl + m!.hinten).toBe("Im Schnitt kamen Bus und Bahn 8,5 Minuten später als geplant.");
    const mh = kopfsatz(teilweise(ICE), "mittel", 5, "Gestern");
    expect(mh!.vorne + mh!.zahl + mh!.hinten).toBe("Gestern kamen Bus und Bahn im Schnitt 8,5 Minuten später als geplant.");
    expect(kopfsatz(teilweise({ kacheln: [{ kennzahl: "puenktlichkeit", wert: null }] }), "puenktlichkeit", 5)).toBeNull();
  });

  it("nennt die übrigen Kennzahlen, ohne die gewählte zu wiederholen", () => {
    expect(text(nebensatz(teilweise(ICE), "puenktlichkeit"))).toBe("Im Schnitt kamen sie 8,5 Minuten später als geplant. 2,2 von 100 Halten fielen aus.");
    // Statistikwörter stehen nur noch in „So wurde gerechnet“
    expect(text(nebensatz(teilweise(ICE), "puenktlichkeit"))).not.toContain("Echtzeit");
    expect(grundlageSatz(teilweise(ICE), 5)).toBe("Pünktlich heißt: höchstens 5 Minuten später als im Fahrplan. Fällt ein Halt aus, zählt er als unpünktlich. Gezählt sind nur Halte, für die die tatsächliche Zeit gemeldet wurde: 98,7 % von 44.150.");
    expect(text(nebensatz(teilweise(ICE), "mittel"))).not.toContain("Im Schnitt");
  });

  it("zeigt auf der Karte je Name einen Bahnhof in Deutschland", () => {
    const orte = kartenOrte({ bahnhoefe: [
      teilweise({ name: "Pasing", lat: 48.15, lon: 11.46, kennzahl: 80, halte: 100 }),
      teilweise({ name: "Pasing", lat: 48.14, lon: 11.45, kennzahl: 70, halte: 300 }),
      teilweise({ name: "Amsterdam Centraal", lat: 52.379, lon: 4.9, kennzahl: 60, halte: 500 }),
      teilweise({ name: "Wien Hbf", lat: 48.18, lon: 16.37, kennzahl: 60, halte: 500 }),
    ] });
    expect(orte.map((o) => [o.name, o.anteil])).toEqual([["Pasing", 70]]);
  });

  it("zeigt Gleiswechsel nur, wenn sie zur Auswahl passen", () => {
    expect(gleisPasst([])).toBe(true);
    expect(gleisPasst([{ dimension: "bahnhof", operator: "ist", werte: ["Köln Hbf"] }])).toBe(true);
    expect(gleisPasst([{ dimension: "gattung", operator: "ist", werte: ["ICE"] }])).toBe(false);
    const g = { gefunden: true, halte: 572466, wechsel: 17108, prozent: 2.988, bahnhoefe: [{ bahnhof: "Ohlsdorf", prozent: 43.6 }, { bahnhof: "Mühldorf (Oberbay)", prozent: 81.46 }] };
    expect(gleisSatz(teilweise(g))).toBe("3,0 % der Züge hielten an einem anderen Gleis als geplant, am häufigsten in Mühldorf (Oberbay) mit 81 %.");
    expect(gleisSatz(teilweise(g), "Köln Hbf")).toBe("3,0 % der Züge in Köln Hbf hielten an einem anderen Gleis als geplant.");
    expect(gleisSatz(teilweise({ gefunden: false }))).toBe("");
  });
});

describe("Erkunden: Verlauf, Listen, Karte", () => {
  const P = String.fromCharCode(160) + "%";

  it("zeichnet ab zwei Tagen je Tag eine Säule, Tage mit wenig Daten blass", () => {
    const d = { verlauf_stufe: "tag", verlauf: [{ wert: "2026-12-14", kennzahl: 91, halte: 10, wenig_daten: false }, { wert: "2026-12-15", kennzahl: 4.25, halte: 3, wenig_daten: true }] };
    expect(tageVerlauf(teilweise(d), "mittel")).toEqual([
      { zeit: "2026-12-14", wert: 91, text: "91,0 min", blass: false },
      { zeit: "2026-12-15", wert: 4.25, text: "4,3 min", blass: true },
    ]);
    expect(tageVerlauf(teilweise(d), "halte").map((t) => t.wert)).toEqual([10, 3]);
    expect(tageVerlauf(teilweise({ verlauf_stufe: "stunde", verlauf: d.verlauf }), "mittel")).toEqual([]);
  });

  it("führt jeden Wert einer Liste weiter: Orte, Linien, Züge auf ihre Seite, anderes nach Erkunden", () => {
    expect(wertZiel("bahnhof", "Köln Hbf")).toBe("/ort/K%C3%B6ln%20Hbf");
    expect(wertZiel("linie", "RE5 · National Express")).toBe("/linie/RE5%20%C2%B7%20National%20Express");
    expect(wertZiel("gattung", "ICE", { von: "2026-12-10", bis: "2026-12-16", bundesland: "Hessen" })).toBe("/erkunden?von=2026-12-10&bis=2026-12-16&bundesland=Hessen&gattung=ICE");
  });

  it("ordnet Zeitstufen in ihrer Folge, Zugarten nach Wert und lässt Werte mit wenig Daten weg", () => {
    const wochentag = { schluessel: "wochentag", werte: "stufen", stufen: ["Montag", "Dienstag", "Mittwoch"] };
    const l = { eintraege: [{ wert: "Mittwoch", kennzahl: 80, halte: 9 }, { wert: "Montag", kennzahl: 95, halte: 9, wenig_daten: true }] };
    const a = listenZeilen(teilweise(l), teilweise(wochentag), "puenktlichkeit");
    expect(a.zeilen.map((z) => [z.name, z.text, z.stufe])).toEqual([["Montag", `95,0${P}`, "gut"], ["Mittwoch", `80,0${P}`, "schlecht"]]);
    expect(a.ordnung).toBe("gegeben");
    expect(a.bis).toBe(100);
    const gattung = { schluessel: "gattung", name: "Gattung", werte: "stufen", stufen: ["ICE", "IC", "Fernzug sonstige"] };
    const g = listenZeilen(teilweise({ eintraege: [{ wert: "ICE", kennzahl: 75, halte: 90 }, { wert: "Fernzug sonstige", kennzahl: 62, halte: 80 }] }), teilweise(gattung), "puenktlichkeit");
    expect(g.ordnung).toBe("aufsteigend");
    expect(g.zeilen.map((z) => z.name)).toEqual(["ICE", "andere Fernzüge"]);
    const linie = { schluessel: "linie", werte: "liste" };
    const b = listenZeilen(teilweise({ eintraege: [{ wert: "RE1", kennzahl: 6.1, halte: 900 }, { wert: "RE2", kennzahl: 9, halte: 4, wenig_daten: true }] }), teilweise(linie), "mittel");
    expect(b.zeilen.map((z) => [z.name, z.text, z.stufe])).toEqual([["RE1", "6,1 min", undefined]]);
    expect(b.ohne).toBe(1);
    expect(listenFrage(teilweise(linie), { liste_max: 200 })).toEqual({ dimension: "linie", anzahl: 200, reihenfolge: "schlechteste", suche: "" });
    expect(listenFrage(teilweise(wochentag), teilweise({})).reihenfolge).toBe("meiste");
  });

  it("schreibt eine Liste als CSV mit Kopf, Semikolon und deutschem Komma", () => {
    const csv = listenCsv(teilweise({ eintraege: [teilweise({ wert: 'Bus "A"', kennzahl: 91.5, halte: 10, mit_echtzeit: 9 })] }), "Linie", "Pünktlichkeit (%)");
    expect(csv).toBe('﻿"Linie";"Pünktlichkeit (%)";"Halte";"Halte mit gemeldeter Zeit"\r\n"Bus ""A""";"91,5";"10";"9"');
  });

  it("färbt die Karte bei anderen Kennzahlen nach Vierteln, kleine Verspätung ist gut", () => {
    const b = (name: string, kennzahl: number, lon: number) => ({ name, kennzahl, halte: 100, lat: 51, lon });
    const antwort = { bahnhoefe: [b("A", 1, 7), b("B", 2, 8), b("C", 3, 9), b("D", 4, 10), b("E", 9, 11)] };
    const orte = kartenOrte(teilweise(antwort), 80, "mittel");
    expect(orte.map((o) => [o.name, o.stufe, o.text])).toEqual([["A", "gut", "1,0 min"], ["B", "gut", "2,0 min"], ["C", "zaeh", "3,0 min"], ["D", "schlecht", "4,0 min"], ["E", "schlecht", "9,0 min"]]);
    expect(kartenOrte(teilweise(antwort), 80, "puenktlichkeit")[0].stufe).toBeUndefined();
    expect(kartenLegende("mittel", { kennzahlen: [teilweise({ schluessel: "mittel", name: "Mittlere Verspätung" })] })![0].text).toBe("Mittlere Verspätung: bestes Viertel");
    expect(kartenLegende("puenktlichkeit")).toBeNull();
  });
});

describe("Gleiswechsel als Bild", () => {
  it("zeigt je Stunde den Anteil, dünne Stunden blass, und die Bahnhöfe mit ihrer Seite", () => {
    const g = { gefunden: true, halte: 1000, min_halte: 200, stunden: [{ stunde: 2, halte: 668, prozent: 9.13 }, { stunde: 3, halte: 92, prozent: 7.2 }],
      bahnhoefe: [{ bahnhof: "Mühldorf (Oberbay)", halte: 232, prozent: 81.47 }] };
    const b = gleisBild(teilweise(g));
    expect(b.stunden).toHaveLength(24);
    expect(b.stunden.slice(1, 4).map((s) => [s.zeit, s.wert, s.blass])).toEqual([["01", null, false], ["02", 9.13, false], ["03", 7.2, true]]);
    expect(b.bahnhoefe[0]).toMatchObject({ name: "Mühldorf (Oberbay)", text: "81\u00a0%", href: "/ort/M%C3%BChldorf%20(Oberbay)" });
    expect(gleisBild(teilweise({ gefunden: false }))).toEqual({ stunden: [], bahnhoefe: [] });
  });
});
