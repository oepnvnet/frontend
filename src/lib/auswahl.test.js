import { describe, expect, it } from "vitest";
import { leseAuswahl, mitWert, ohneWert, serverAuswahl, zeitraumArt } from "./auswahl.js";
import { lies, pfad } from "./weg.svelte.js";

const jetzt = new Date("2026-12-17T10:00:00Z");
const DIM = ["gattung", "bahnhof", "bundesland", "linie", "stunde"];
const KZ = ["puenktlichkeit", "mittel"];
const auswahl = (adresse) => leseAuswahl(lies(adresse).frage, { dimensionen: DIM, kennzahlen: KZ, jetzt });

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
    frage = { ...frage, ...ohneWert(frage, "gattung", "ist", "Bus") };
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
});
