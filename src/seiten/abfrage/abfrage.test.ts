import { describe, expect, it } from "vitest";
import { abfrage, alsCsv, csvName, gezeichnet, pivotFrage, vorlageWerte } from "./abfrage.ts";
import { teilweise, vonArt } from "../../lib/testhilfe.ts";

const ANTWORT = {
  von: "2026-12-16", bis: "2026-12-16",
  kennzahl: { schluessel: "puenktlichkeit", name: "Pünktlichkeit", einheit: "%" },
  dimensionen: [{ schluessel: "gattung", name: "Gattung" }],
  zellen: [{ stufen: ["Bus"], wert: 91.6, halte: 13820765, mit_echtzeit: 10962158, wenig_daten: false }, { stufen: ['IC "Rhein"'], wert: 63.3, halte: 120, mit_echtzeit: 110, wenig_daten: true }],
  gesamt: { stufen: [""], wert: 91.4, halte: 16440237, mit_echtzeit: 13451542, wenig_daten: false },
};

describe("Abfrage", () => {
  it("fragt mit der Toleranz nur bei der Pünktlichkeit", () => {
    const basis = { von: "2026-12-16", bis: "2026-12-16", toleranz_min: 3, filter: [] };
    expect(abfrage(teilweise({ kennzahl: "puenktlichkeit", toleranz: 3, je: ["gattung"] }), basis)).toMatchObject({ kennzahl: "puenktlichkeit", toleranz_min: 3, dimensionen: ["gattung"] });
    expect(abfrage(teilweise({ kennzahl: "mittel", toleranz: 3, je: [] }), basis).toleranz_min).toBe(0);
  });

  it("schreibt die Antwort als CSV für Tabellenprogramme", () => {
    const zeilen = alsCsv(teilweise(ANTWORT)).split("\r\n");
    expect(zeilen[0]).toBe('﻿"Gattung";"Pünktlichkeit (%)";"Halte";"mit gemeldeter Zeit";"wenige Halte"');
    expect(zeilen[1]).toBe('"Bus";91,6;13820765;10962158;nein');
    expect(zeilen[2]).toBe('"IC ""Rhein""";63,3;120;110;ja');
    expect(alsCsv(teilweise({ ...ANTWORT, dimensionen: [], zellen: [] })).split("\r\n")[1]).toBe("91,4;16440237;13451542;nein");
    expect(csvName(teilweise(ANTWORT))).toBe("oepnv-net-puenktlichkeit-2026-12-16.csv");
  });

  it("übernimmt aus einer Vorlage Kennzahl und Aufteilung", () => {
    const v = { frage: { kennzahl: "mittel", dimensionen: ["stunde", "wochentag"], filter: [{ dimension: "linie", operator: "ist", werte: [] }] } };
    expect(vorlageWerte(teilweise(v))).toEqual({ kennzahl: "mittel", je: "stunde,wochentag" });
  });
});

describe("Abfrage als Bild", () => {
  const P = String.fromCharCode(160) + "%";
  const K = { schluessel: "puenktlichkeit", name: "Pünktlichkeit", einheit: "%", hoeher_besser: true };
  const GATTUNG = { schluessel: "gattung", name: "Gattung", werte: "stufen", stufen: ["ICE", "IC", "RE", "Bus"] };
  const STUNDE = { schluessel: "stunde", name: "Stunde", werte: "liste", sortierung: "wert" };

  it("zeichnet eine Dimension als Liste in der Folge ihrer Stufen, ohne Werte mit wenig Daten", () => {
    const a = { kennzahl: K, dimensionen: [GATTUNG], zellen: [
      { stufen: ["Bus"], wert: 91.6, halte: 100 }, { stufen: ["ICE"], wert: 66.7, halte: 50 }, { stufen: ["IC"], wert: 63, halte: 4, wenig_daten: true },
    ] };
    const g = vonArt(gezeichnet(teilweise(a), { von: "2026-12-16", bis: "2026-12-16", je: "gattung" }), "liste");
    expect(g.art).toBe("liste");
    expect(g.zeilen.map((z) => [z.name, z.text, z.stufe])).toEqual([["ICE", `66,7${P}`, "schlecht"], ["Bus", `91,6${P}`, "gut"]]);
    expect(g.ohne).toBe(1);
    expect(g.zeilen[0].href).toBe("/erkunden?von=2026-12-16&bis=2026-12-16&gattung=ICE");
  });

  it("kreuzt zwei Dimensionen in einer Tabelle, Zellen führen nach Erkunden mit beiden Bedingungen", () => {
    const a = { kennzahl: K, dimensionen: [STUNDE, GATTUNG], zellen: [
      { stufen: ["08 Uhr", "RE"], wert: 80, halte: 10 }, { stufen: ["07 Uhr", "RE"], wert: 90, halte: 10 },
      { stufen: ["07 Uhr", "ICE"], wert: 70, halte: 3, wenig_daten: true },
    ] };
    const g = vonArt(gezeichnet(teilweise(a), {}), "tabelle");
    expect(g.art).toBe("tabelle");
    expect(g.zeilen.map((z) => z.name)).toEqual(["7 Uhr", "8 Uhr"]);
    expect(g.spalten.map((s) => s.name)).toEqual(["ICE", "RE"]);
    expect(g.werte.map((r) => r.map((c) => c && [c.wert, !!c.blass]))).toEqual([[[70, true], [90, false]], [null, [80, false]]]);
    expect(g.werte[0][1]!.href).toBe("/erkunden?stunde=07+Uhr&gattung=RE");
    expect(g.ecke).toBe("%");
  });

  it("legt die Dimension mit vielen Werten in die Zeilen", () => {
    const LINIE = { schluessel: "linie", name: "Linie", werte: "liste", sortierung: "anzahl" };
    const zellen = Array.from({ length: 20 }, (_, i) => ({ stufen: ["Montag", `L${i}`], wert: 90, halte: 100 - i }));
    const g = vonArt(gezeichnet(teilweise({ kennzahl: K, dimensionen: [{ schluessel: "wochentag", werte: "stufen", stufen: ["Montag"] }, LINIE], zellen }), {}), "tabelle");
    expect(g.zeilen).toHaveLength(20);
    expect(g.zeilen[0]).toMatchObject({ name: "L0", href: "/linie/L0" });
    expect(g.spalten.map((s) => s.name)).toEqual(["Mo"]);
  });

  it("fragt den Pivot nach den Dimensionen, die er kennt, sonst je Tag", () => {
    const a = { je: ["stunde", "linie"], toleranz: 5 };
    expect(pivotFrage(teilweise(a), { von: "a", bis: "b", filter: [] }, ["stunde", "gattung"])).toEqual({ von: "a", bis: "b", filter: [], toleranz_min: 5, dimensionen: ["stunde"] });
    expect(pivotFrage(teilweise({ je: [], toleranz: 3 }), teilweise({}), ["stunde"]).dimensionen).toEqual(["tag"]);
  });
});
