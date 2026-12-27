import { describe, expect, it } from "vitest";
import { abschnitte, rechnung } from "./zusammenhaenge.ts";
import { ZUSAMMENHAENGE } from "./beispiel.ts";
import type { Aussage, Zusammenhaenge } from "../../lib/antworten.ts";

const mit = (...aussagen: Aussage[]): Zusammenhaenge => ({ ...ZUSAMMENHAENGE, aussagen });
const aussage = (frage: Aussage["frage"], art: Aussage["art"], rest: Partial<Aussage> = {}): Aussage => ({
  frage, art, mit: 6, ohne: 8.7, unterschied: -2.7, von: -3.4, bis: -1.8, tage: 24, vergleichstage: 49, grundlage: "Werktagen mit Schule", haelften: [], quellen: [], ...rest,
});
const spielStunden = (werte: [number, number][]) => werte.map(([wert, m]) => ({ wert, mit: m, ohne: 7, unterschied: m - 7, von: 0, bis: 1, tage: 30, vergleichstage: 70 }));

describe("abschnitte", () => {
  it("eröffnet mit dem Heimspiel, danach der Regen; der erste Satz nennt eine Zahl, die weiteren beide", () => {
    expect(abschnitte(ZUSAMMENHAENGE).map((a) => a.satz)).toEqual([
      "Rund ums Heimspiel sind 13 von 100 Bussen am Stadion zu spät.", "Bei Regen sind 21 von 100 Zügen zu spät, im Trockenen 17.",
    ]);
  });

  it("nimmt je Thema das Verkehrsmittel aus der Adresse und überhört eines ohne Aussage", () => {
    const [spiel, regen] = abschnitte(ZUSAMMENHAENGE, { spiel: "zug", regen: "bus" });
    expect([spiel.art, regen.art]).toEqual(["bus", "bus"]);
    expect(spiel.arten.map((o) => o.wert)).toEqual(["bus", "stadtbahn"]);
  });

  it("lässt ein Thema ohne Aussage weg; das nächste eröffnet die Seite", () => {
    const nurRegen = abschnitte(mit(...ZUSAMMENHAENGE.aussagen.filter((a) => a.frage === "regen")));
    expect(nurRegen.map((a) => a.satz)).toEqual(["Bei Regen sind 21 von 100 Zügen zu spät."]);
    expect(abschnitte(mit())).toEqual([]);
    expect(abschnitte(null)).toEqual([]);
  });

  it("zeigt ein neues Thema ohne eigene Folge mit hundert Punkten; ist es seltener zu spät, nennt der Satz beide Zahlen", () => {
    const [, ferien] = abschnitte(mit(ZUSAMMENHAENGE.aussagen.find((a) => a.frage === "regen")!, aussage("ferien", "bus")));
    expect(ferien).toMatchObject({ frage: "ferien", satz: "In den Schulferien sind 6 von 100 Bussen zu spät, an Schultagen 9.", saeulen: null, ringe: null });
    const [, sturm] = abschnitte(mit(ZUSAMMENHAENGE.aussagen.find((a) => a.frage === "regen")!, aussage("sturm", "bus", { mit: 12, ohne: 9 })));
    expect(sturm.satz).toBe("Bei Sturm sind 12 von 100 Bussen zu spät.");
  });

  it("nennt die Stunde, in der am häufigsten etwas zu spät kam, aus den Daten", () => {
    const titel = (werte: [number, number][]) => abschnitte(mit(aussage("spiel", "bus", { teile: { stunde: spielStunden(werte) } })))[0].saeulen?.titel;
    expect(titel([[-1, 17], [0, 10], [3, 15]])).toBe("Am häufigsten zu spät: eine Stunde vor dem Anpfiff");
    expect(titel([[-1, 12], [0, 10], [3, 15]])).toBe("Am häufigsten zu spät: drei Stunden nach dem Anpfiff");
    expect(titel([[-1, 12], [0, 10]])).toBeUndefined(); // zwei Stunden sind kein Verlauf
  });

  it("behauptet „je näher, desto häufiger“ und „je stärker, desto häufiger“ nur, wenn die Zahlen es zeigen", () => {
    const teil = (werte: number[], ab = 0) => werte.map((m, i) => spielStunden([[i + ab, m]])[0]);
    const ringe = (werte: number[]) => abschnitte(mit(aussage("spiel", "bus", { teile: { entfernung: teil(werte) } })))[0].ringe?.titel;
    expect(ringe([18, 13, 11, 8])).toBe("Je näher am Stadion, desto häufiger zu spät");
    expect(ringe([18, 9, 13, 8])).toBe("Nach Entfernung zum Stadion");
    expect(ringe([9, 9, 8.5])).toBe("Nach Entfernung zum Stadion");
    const regen = (werte: number[]) => abschnitte(mit(aussage("regen", "bus", { teile: { staerke: teil(werte, 1) } })))[0].saeulen?.titel;
    expect(regen([20, 20, 22, 25])).toBe("Je stärker der Regen, desto häufiger zu spät");
    expect(regen([20, 25, 22, 23])).toBe("Von ein paar Tropfen bis sehr stark");
  });

  it("nennt nie eine Ursache", () => {
    const alle = (["spiel", "regen", "ferien", "schnee", "frost", "sturm", "feiertag"] as const).map((f) => aussage(f, "bus"));
    const texte = abschnitte(mit(...alle)).flatMap((a) => [a.satz, ...Object.values(a.worte)]);
    expect(texte).toHaveLength(28);
    expect(texte.filter((t) => /wegen|weil|durch|verursach|führt zu|Grund/i.test(t))).toEqual([]);
  });
});

describe("rechnung", () => {
  it("nennt Zeitraum, Tage und Bereich je Verkehrsmittel und jede Quelle einmal mit ihrer Lizenz", () => {
    const r = rechnung(ZUSAMMENHAENGE);
    expect(r.zeitraum).toBe("6. Oktober 2026 bis 23. Dezember 2026");
    expect(r.themen.map((t) => t.zeilen.length)).toEqual([2, 3]);
    expect(r.themen[0].zeilen[0]).toBe("Bus: 12,5 statt 7,6 von 100, an 32 Tagen gegen 42. Der Unterschied liegt mit 95 % Sicherheit zwischen 3,2 und 6,7.");
    expect(r.quellen.map((q) => [q.name, q.lizenz])).toEqual([["Deutscher Wetterdienst", "CC BY 4.0"], ["OpenLigaDB (ODbL)", ""]]);
  });
});
