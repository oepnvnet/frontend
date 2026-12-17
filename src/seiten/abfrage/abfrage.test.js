import { describe, expect, it } from "vitest";
import { abfrage, alsCsv, csvName, offeneBedingung, vorlageWerte } from "./abfrage.js";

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
    expect(abfrage({ kennzahl: "puenktlichkeit", toleranz: 3, je: ["gattung"] }, basis)).toMatchObject({ kennzahl: "puenktlichkeit", toleranz_min: 3, dimensionen: ["gattung"] });
    expect(abfrage({ kennzahl: "mittel", toleranz: 3, je: [] }, basis).toleranz_min).toBe(0);
  });

  it("schreibt die Antwort als CSV für Tabellenprogramme", () => {
    const zeilen = alsCsv(ANTWORT).split("\r\n");
    expect(zeilen[0]).toBe('﻿"Gattung";"Pünktlichkeit (%)";"Halte";"mit Echtzeit";"wenig Daten"');
    expect(zeilen[1]).toBe('"Bus";91,6;13820765;10962158;nein');
    expect(zeilen[2]).toBe('"IC ""Rhein""";63,3;120;110;ja');
    expect(alsCsv({ ...ANTWORT, dimensionen: [], zellen: [] }).split("\r\n")[1]).toBe("91,4;16440237;13451542;nein");
    expect(csvName(ANTWORT)).toBe("oepnv-net-puenktlichkeit-2026-12-16.csv");
  });

  it("übernimmt aus einer Vorlage Kennzahl, Aufteilung und die Bedingung, die noch fehlt", () => {
    const v = { frage: { kennzahl: "mittel", dimensionen: ["stunde", "wochentag"], filter: [{ dimension: "linie", operator: "ist", werte: [] }] } };
    expect(vorlageWerte(v)).toEqual({ kennzahl: "mittel", je: "stunde,wochentag" });
    expect(offeneBedingung(v)).toBe("linie");
    expect(offeneBedingung({ frage: { filter: [] } })).toBe("");
  });
});
