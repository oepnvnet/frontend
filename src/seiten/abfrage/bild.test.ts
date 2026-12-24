import { describe, expect, it } from "vitest";
import { beispiele, beispielFragen, besteLinien, besteSatz, bildJe, gezeichnet, kopfAbfrage, linieGesagt, wasWort, zeitWort } from "./abfrage.ts";
import { teilweise, vonArt } from "../../lib/testhilfe.ts";

const jetzt = new Date("2026-12-17T10:00:00Z");
const K = { schluessel: "puenktlichkeit", name: "Pünktlichkeit", einheit: "%" };
const leer = { von: "", bis: "", bedingungen: [], je: [] };
const text = (t: [string, ...unknown[]][] | null) => t!.map(([x]) => x).join("");

describe("Abfrage ohne Eingabe", () => {
  it("zeichnet ohne Aufteilung den Tag Stunde für Stunde, die Adresse bleibt schlicht", () => {
    expect(bildJe(teilweise(leer))).toEqual(["stunde"]);
    expect(bildJe(teilweise({ ...leer, je: ["linie"] }))).toEqual(["linie"]);
    const a = { kennzahl: K, dimensionen: [{ schluessel: "stunde" }], zellen: [{ stufen: ["07 Uhr"], wert: 91, halte: 900 }, { stufen: ["08 Uhr"], wert: 80, halte: 9, wenig_daten: true }] };
    const g = vonArt(gezeichnet(teilweise(a), {}), "stunden");
    expect(g.art).toBe("stunden");
    expect(g.werte[7]).toMatchObject({ zeit: "07", anteil: 91 });
    expect(g.werte[8]).toBeNull();
  });

  it("zeichnet Tage als Säulen, jeder Tag führt nach Erkunden", () => {
    const a = { kennzahl: K, dimensionen: [{ schluessel: "tag", sortierung: "wert" }], zellen: [{ stufen: ["2026-12-15"], wert: 90, halte: 9 }, { stufen: ["2026-12-14"], wert: 95, halte: 9 }] };
    const g = vonArt(gezeichnet(teilweise(a), { zugnummer: "ICE 1" }), "tage");
    expect(g.art).toBe("tage");
    expect(g.werte.map((w) => w.zeit)).toEqual(["2026-12-14", "2026-12-15"]);
    expect(g.werte[0].href).toBe("/erkunden?von=2026-12-14&bis=2026-12-14&zugnummer=ICE+1");
  });

  it("sagt die Antwort in Alltagssprache statt mit Statistikwörtern", () => {
    const a = { kennzahl: K, gesamt: { wert: 96.6 } };
    expect(text(kopfAbfrage(teilweise(a), teilweise(leer), false, jetzt))).toBe("Heute waren Bus und Bahn bei 97 von 100 Halten pünktlich.");
    expect(text(kopfAbfrage(teilweise(a), teilweise(leer), true, jetzt))).toBe("In den letzten 24 Stunden waren Bus und Bahn bei 97 von 100 Halten pünktlich.");
    const re5 = { ...leer, von: "2026-12-16", bis: "2026-12-16", bedingungen: [{ dimension: "linie", operator: "ist", werte: ["RE5 · National Express"] }] };
    expect(text(kopfAbfrage(teilweise(a), teilweise(re5), false, jetzt))).toBe("RE5: gestern waren Bus und Bahn bei 97 von 100 Halten pünktlich.");
    expect(text(kopfAbfrage(teilweise({ kennzahl: { schluessel: "mittel" }, gesamt: { wert: 1.44 } }), teilweise(leer), false, jetzt))).toBe("Heute kamen Bus und Bahn im Schnitt 1,4 Minuten später als geplant.");
    expect(kopfAbfrage(teilweise({ kennzahl: K, gesamt: { wert: null } }), teilweise(leer), false, jetzt)).toBeNull();
    expect(zeitWort(teilweise({ von: "2026-12-10", bis: "2026-12-16" }), false, jetzt)).toBe("Vom 10. bis 16. Dezember");
    expect(zeitWort(teilweise({ von: "2026-11-20", bis: "2026-12-16" }), false, jetzt)).toBe("Vom 20. November bis 16. Dezember");
    expect(wasWort(teilweise({ bedingungen: [{ dimension: "linie", operator: "ist", werte: ["RE1 · NX", "RE1 · DB"] }] }))).toBe("RE1 (NX) und RE1 (DB)");
    expect(wasWort(teilweise({ bedingungen: [{ dimension: "bahnhof", operator: "ist", werte: ["A", "B", "C"] }, { dimension: "x", operator: "ist_nicht", werte: ["D"] }] }))).toBe("A, B und 1 weitere");
  });

  it("nennt den besten und den schlechtesten Wert mit genug Daten", () => {
    const a = { kennzahl: K, dimensionen: [{ schluessel: "stunde" }], zellen: [
      { stufen: ["03 Uhr"], wert: 99 }, { stufen: ["16 Uhr"], wert: 83 }, { stufen: ["04 Uhr"], wert: 10, wenig_daten: true },
    ] };
    expect(besteSatz(teilweise(a))).toBe("Am besten: um 3 Uhr (99,0 %). Am schlechtesten: um 16 Uhr (83,0 %).");
  });

  it("macht aus jeder Frage einen Verweis mit einem Beispiel aus den Daten", () => {
    const b = beispiele(
      teilweise({ listen: [{ dimension: "bahnhof", eintraege: [{ wert: "Köln Hbf" }] }, { dimension: "zugnummer", eintraege: [{ wert: "ICE 1 578" }] }] }),
      teilweise({ listen: [{ dimension: "linie", eintraege: [{ wert: "RE1 · NX" }, { wert: "RE5 · NX" }] }] }),
    );
    expect(b).toEqual({ linien: ["RE1 · NX", "RE5 · NX"], bahnhof: "Köln Hbf", zug: "ICE 1 578" });
    const f = beispielFragen(b, jetzt);
    expect(f.map((x) => x.titel)).toEqual(["Wie pünktlich ist eine Linie?", "Wie pünktlich ist ein Bahnhof?", "Mein Zug", "Zwei Linien vergleichen", "Wann ist es am schlimmsten?", "Wo ist es am schlimmsten?"]);
    expect(f[0].href).toBe("/abfrage?von=2026-12-16&bis=2026-12-16&je=stunde&linie=RE1+%C2%B7+NX");
    expect(f[3].href).toBe("/abfrage?von=2026-12-10&bis=2026-12-16&je=linie&linie=RE1+%C2%B7+NX&linie=RE5+%C2%B7+NX");
    expect(beispielFragen({ linien: ["RE1 · NX", "RE1 · DB Regio"] }, jetzt).find((x) => x.titel === "Zwei Linien vergleichen")!.beispiel).toBe("RE1 (NX) und RE1 (DB Regio) in der letzten Woche");
    // Dieselbe Linie unter zwei Schreibweisen ihres Betreibers ist kein Vergleich: die zweite Linie trägt einen anderen Namen
    const odeg = beispiele(teilweise({}), teilweise({ listen: [{ dimension: "linie", eintraege: [
      { wert: "RE1 · Ostdeutsche Eisenbahn GmbH" }, { wert: "RE1 · ODEG Ostdeutsche Eisenbahn GmbH" }, { wert: "RE7 · DB Regio AG Nordost" }] }] }));
    expect(odeg.linien).toEqual(["RE1 · Ostdeutsche Eisenbahn GmbH", "RE7 · DB Regio AG Nordost"]);
    expect(beispielFragen(odeg, jetzt).find((x) => x.titel === "Zwei Linien vergleichen")!.beispiel).toBe("RE1 und RE7 in der letzten Woche");
    // Ohne Beispiele aus den Daten bleiben die Fragen, die keins brauchen
    expect(beispielFragen({}, jetzt).map((x) => x.titel)).toEqual(["Wann ist es am schlimmsten?", "Wo ist es am schlimmsten?"]);
  });

  it("zeigt die pünktlichsten und unpünktlichsten Linien mit genug Daten, jede mit ihrer Seite", () => {
    const d = { listen: [
      { dimension: "linie", eintraege: [{ wert: "S1 · DB", kennzahl: 99, mit_echtzeit: 900 }, { wert: "X · Y", kennzahl: 98, mit_echtzeit: 900, wenig_daten: true }] },
      { dimension: "linie", eintraege: [{ wert: "RE7 · NX", kennzahl: 62, mit_echtzeit: 900 }] },
    ] };
    const l = besteLinien(teilweise(d));
    expect(l.beste.map((z) => z.name)).toEqual(["S1, DB"]);
    expect(l.schlechteste[0]).toMatchObject({ name: "RE7, NX", stufe: "schlecht", href: "/linie/RE7%20%C2%B7%20NX" });
  });

  it("nennt keine Linie, deren Zahl nicht glaubhaft oder zu dünn ist", () => {
    // Aus /erkunden/abfrage am 17.12.2026: Ulm (SWU) mit dem bekannten Fehler im Datenstrom; auch die Linie 10 der SWU
    // fällt heraus, obwohl sie für sich über 20 % liegt
    const d = { listen: [
      { dimension: "linie", eintraege: [
        { wert: "3 · Erfurter Verkehrsbetriebe AG", kennzahl: 100, mit_echtzeit: 3752 },
        { wert: "3 · GVB Verkehrs- und Betriebsgesellschaft Gera mbH", kennzahl: 99.6, mit_echtzeit: 3347 },
        { wert: "21 · SV Chemnitz Bus", kennzahl: 99.4, mit_echtzeit: 2978 },
      ] },
      { dimension: "linie", eintraege: [
        { wert: "5 · SWU Verkehr", kennzahl: 7.4, mit_echtzeit: 2774 },
        { wert: "65 · Heidenheimer Verkehrsgesellschaft1", kennzahl: 10.3, mit_echtzeit: 301 },
        { wert: "RB34 · DB Regio AG Mitte Region Hessen", kennzahl: 28.2, mit_echtzeit: 294 },
        { wert: "634 · Stadtwerke Bonn", kennzahl: 31.9, mit_echtzeit: 540 },
        { wert: "10 · SWU Verkehr", kennzahl: 39, mit_echtzeit: 1200 },
      ] },
    ] };
    const l = besteLinien(teilweise(d));
    expect(l.beste.map((z) => z.name)).toEqual(["Linie 3, Erfurter Verkehrsbetriebe", "Linie 3, GVB Verkehrs- und Betriebsgesellschaft Gera", "Linie 21, SV Chemnitz Bus"]);
    expect(l.schlechteste.map((z) => z.name)).toEqual(["Linie 634, Stadtwerke Bonn"]);
  });

  it("nennt eine Linie so, wie man sie sagt", () => {
    expect(linieGesagt("4 · SWU Verkehr")).toBe("Linie 4, SWU Verkehr");
    expect(linieGesagt("RE7 · DB Regio AG Nordost")).toBe("RE7, DB Regio Nordost");
    expect(linieGesagt("3 · Erfurter Verkehrsbetriebe AG")).toBe("Linie 3, Erfurter Verkehrsbetriebe");
    expect(linieGesagt("S1")).toBe("S1");
  });
});
