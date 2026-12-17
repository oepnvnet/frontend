import { expect, it } from "vitest";
import { ortZusatz } from "./ortssuche.js";

it("nennt die Stadt nur, wenn der Name des Halts sie nicht enthält", () => {
  expect(ortZusatz({ wert: "Bad Salzdetfurth/Bahnhof", zusatz: "Bad Salzdetfurth · Landkreis Hildesheim" })).toBe("");
  expect(ortZusatz({ wert: "Frankfurt (Main) Hbf", zusatz: "Frankfurt am Main" })).toBe("");
  expect(ortZusatz({ wert: "Wilhelmshöhe", zusatz: "Kassel · Kreisfreie Stadt Kassel" })).toBe("Kassel");
  expect(ortZusatz({ wert: "Köln Hbf", halte: 1200 })).toBe("");
});
