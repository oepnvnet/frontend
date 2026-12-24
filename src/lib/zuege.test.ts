import { expect, it } from "vitest";
import { linieGenannt, zugAusListe, zugGesagt, zugTitel } from "./zuege.ts";

it("nennt einen Fernzug mit der Nummer des Zugs, nicht der Linie", () => {
  expect([zugTitel("ICE 91", "229"), zugTitel("IC 35", "2205"), zugTitel("THA", "9424"), zugTitel("ICE", "578")]).toEqual(["ICE 229", "IC 2205", "Eurostar 9424", "ICE 578"]);
  expect(zugTitel("ICE 91")).toBe("ICE");
  expect([zugTitel("RE5", "28510"), zugTitel("S19", "32005"), zugTitel("132", "4711")]).toEqual(["RE5", "S19", "132"]);
});

it("liest den Zug aus dem Namen, den der Server ihm gibt", () => {
  expect(["ICE 91 229", "S19 32005", "ICE 578", "ohne Nummer"].map(zugGesagt)).toEqual(["ICE 229", "S19 32005", "ICE 578", "ohne Nummer"]);
  // Nennt der Server den Namen von der Anzeige selbst, gilt der
  expect([zugAusListe({ wert: "FLX 20 1240", anzeige: "FlixTrain 1240" }), zugAusListe({ wert: "ICE 42 618" })]).toEqual(["FlixTrain 1240", "ICE 618"]);
});

it("nennt eine Linie im Fernverkehr eine Linie", () => {
  expect(["ICE 91", "RE5", "ICE"].map(linieGenannt)).toEqual(["ICE-Linie 91", "RE5", "ICE"]);
});
