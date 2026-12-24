import { expect, it } from "vitest";
import { ortZusatz } from "./ortssuche.ts";

it("nennt die Stadt nur, wenn der Name des Halts sie nicht enthält", () => {
  expect(ortZusatz({ wert: "Bad Salzdetfurth/Bahnhof", zusatz: "Bad Salzdetfurth · Landkreis Hildesheim" })).toBe("");
  expect(ortZusatz({ wert: "Frankfurt (Main) Hbf", zusatz: "Frankfurt am Main" })).toBe("");
  expect(ortZusatz({ wert: "Wilhelmshöhe", zusatz: "Kassel · Kreisfreie Stadt Kassel" })).toBe("Kassel");
  expect(ortZusatz({ wert: "Köln Hbf" })).toBe("");
});

it("nennt Stadt und Land, wenn zwei Städte der Liste fast gleich heißen", () => {
  const main = { wert: "Frankfurt (Main) Hauptbahnhof", zusatz: "Frankfurt am Main · Hessen" }, oder = { wert: "Frankfurt(Oder), Bahnhof", zusatz: "Frankfurt · Brandenburg" };
  expect([main, oder].map((w) => ortZusatz(w, [main, oder]))).toEqual(["Frankfurt am Main, Hessen", "Frankfurt, Brandenburg"]);
  expect(ortZusatz(main, [main])).toBe("");
});
