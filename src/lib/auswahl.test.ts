import { describe, expect, it } from "vitest";
import { gewaehltText, verkehrAus, leseAuswahl, mitWert, ohneWert, serverAuswahl, zeitraumArt, zeitraumName } from "./auswahl.ts";
import { lies, pfad } from "./weg.svelte.ts";

const jetzt = new Date("2026-12-17T10:00:00Z");
const DIM = ["gattung", "bahnhof", "bundesland", "linie", "stunde", "bereich"];
const KZ = ["puenktlichkeit", "mittel"];
const auswahl = (adresse: string) => leseAuswahl(lies(adresse).frage, { dimensionen: DIM, kennzahlen: KZ, jetzt });

describe("Auswahl", () => {
  it("liest Zeitraum, Kennzahl, Toleranz, Bedingungen und Aufteilung aus der Adresse", () => {
    const a = auswahl("/abfrage?von=2026-12-10&bis=2026-12-16&kennzahl=mittel&toleranz=3&je=linie,stunde&gattung=ICE&gattung=IC&nicht_bundesland=Bayern");
    expect(a).toEqual({
      von: "2026-12-10", bis: "2026-12-16", kennzahl: "mittel", toleranz: 3, je: ["linie", "stunde"],
      bedingungen: [
        { dimension: "bundesland", operator: "ist_nicht", werte: ["Bayern"] },
        { dimension: "gattung", operator: "ist", werte: ["ICE", "IC"] },
      ],
    });
  });

  it("nimmt auch die Stunde als Bedingung, die auf der Ortsseite Eigenes heißt", () => {
    expect(auswahl("/erkunden?stunde=07+Uhr&gattung=RE&liste=linie").bedingungen).toEqual([
      { dimension: "gattung", operator: "ist", werte: ["RE"] },
      { dimension: "stunde", operator: "ist", werte: ["07 Uhr"] },
    ]);
  });

  it("nimmt Vorgaben für Unbekanntes und gilt ohne Zeitraum für heute", () => {
    const a = auswahl("/erkunden?kennzahl=quatsch&toleranz=7&farbe=rot&je=nichts&von=2027-01-01");
    expect(a).toEqual({ von: "", bis: "", kennzahl: "puenktlichkeit", toleranz: 5, bedingungen: [], je: [] });
    expect(auswahl("/erkunden?von=2026-12-16&bis=2026-12-10")).toMatchObject({ von: "2026-12-10", bis: "2026-12-16" });
    expect(auswahl("/erkunden?von=2026-12-16")).toMatchObject({ von: "2026-12-16", bis: "2026-12-16" });
  });

  it("schreibt eine Bedingung in die Adresse und nimmt sie wieder heraus", () => {
    let frage = lies("/erkunden?nicht_gattung=Bus").frage;
    frage = { ...frage, ...mitWert(frage, "gattung", "ist", "Bus") };
    expect(pfad("erkunden", frage)).toBe("/erkunden?gattung=Bus");
    frage = { ...frage, ...mitWert(frage, "gattung", "ist", "RE") };
    expect(pfad("erkunden", frage)).toBe("/erkunden?gattung=Bus&gattung=RE");
    frage = { ...frage, ...ohneWert(frage, "gattung", "ist", "Bus") } as typeof frage;
    expect(pfad("erkunden", frage)).toBe("/erkunden?gattung=RE");
  });

  it("erkennt den gewählten Zeitraum", () => {
    expect(zeitraumArt(auswahl("/erkunden"), jetzt)).toBe("heute");
    expect(zeitraumArt(auswahl("/erkunden?von=2026-12-16&bis=2026-12-16"), jetzt)).toBe("gestern");
    expect(zeitraumArt(auswahl("/erkunden?von=2026-12-10&bis=2026-12-16"), jetzt)).toBe("woche");
    expect(zeitraumArt(auswahl("/erkunden?von=2026-12-01&bis=2026-12-03"), jetzt)).toBe("zeitraum");
  });

  it("fragt ohne Zeitraum den laufenden Tag oder die letzten 24 Stunden", () => {
    expect(serverAuswahl(auswahl("/erkunden"), false, jetzt)).toEqual({ von: "2026-12-17", bis: "2026-12-17", toleranz_min: 5, filter: [] });
    expect(serverAuswahl(auswahl("/erkunden"), true, jetzt)).toMatchObject({ von: "2026-12-16", bis: "2026-12-17", stunden: 24 });
    expect(serverAuswahl(auswahl("/erkunden?von=2026-12-01&bis=2026-12-03"), true, jetzt)).toMatchObject({ von: "2026-12-01", bis: "2026-12-03" });
  });

  it("zeigt nur, was von der Vorgabe abweicht, und nimmt es einzeln wieder heraus", () => {
    expect(gewaehltText(auswahl("/erkunden"))).toEqual([]);
    const a = auswahl("/erkunden?bahnhof=K%C3%B6ln+Hbf&nicht_bereich=Fernverkehr&toleranz=3");
    const g = gewaehltText(a);
    expect(g.map((x) => x.text)).toEqual(["Köln Hbf", "ohne Fernverkehr", "pünktlich bis 3 Minuten"]);
    const frage = lies("/erkunden?bahnhof=K%C3%B6ln+Hbf&nicht_bereich=Fernverkehr&toleranz=3").frage;
    expect(pfad("erkunden", { ...frage, ...g[1].weg(frage) })).toBe("/erkunden?toleranz=3&bahnhof=K%C3%B6ln+Hbf");
    expect(pfad("erkunden", { ...frage, ...g[2].weg(frage) })).toBe("/erkunden?bahnhof=K%C3%B6ln+Hbf&nicht_bereich=Fernverkehr");
    expect(gewaehltText(auswahl("/abfrage?je=linie,stunde"), { je: true }).map((x) => x.text)).toEqual(["je linie", "je stunde"]);
    expect(zeitraumName({ von: "2026-12-01", bis: "2026-12-03" })).toBe("1.12. bis 3.12.");
    expect(verkehrAus(a)).toBe("Nahverkehr"); // ohne Fernverkehr
    expect(verkehrAus(auswahl("/erkunden?bereich=Fernverkehr"))).toBe("Fernverkehr");
    expect(verkehrAus(auswahl("/erkunden"))).toBe("");
  });
});
