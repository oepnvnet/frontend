import { expect, it, vi } from "vitest";
import { lageDazu } from "./reiseorte.ts";
import type { Holen } from "../../lib/daten.ts";

const ort = (eingabe: string, name: string) => ({ eingabe, name, lat: 0, lon: 0, herkunft: "haltestelle" });
const kennt = (wert: string, zusatz: string) => vi.fn(async () => ({ werte: [{ wert, zusatz, halte: 1 }] })) as unknown as Holen;

it("sagt, in welchem Land ein Ort liegt, der anders heißt als die Eingabe", async () => {
  expect(await lageDazu(ort("Frankfurt", "Frankfurt(Oder), Bahnhof"), kennt("Frankfurt(Oder), Bahnhof", "Frankfurt · Brandenburg"))).toBe("Brandenburg");
  expect(await lageDazu(ort("Stuttgart", "Hauptbahnhof (tief)"), kennt("Hauptbahnhof (tief)", "Stuttgart · Baden-Württemberg"))).toBe("Stuttgart, Baden-Württemberg");
  expect(await lageDazu(ort("Berlin Hbf", "S+U Berlin Hauptbahnhof"), kennt("S+U Berlin Hauptbahnhof", "Berlin · Berlin"))).toBe("");
});

it("nimmt die Gemeinde vom Server, wenn er sie nennt, und fragt dann nicht nach", async () => {
  const lies = kennt("", "");
  expect(await lageDazu({ ...ort("Stuttgart", "Hauptbahnhof (tief)"), gemeinde: "Stuttgart" }, lies)).toBe("Stuttgart");
  expect(await lageDazu({ ...ort("Frankfurt", "Frankfurt (Main) Hauptbahnhof"), gemeinde: "Frankfurt am Main" }, lies)).toBe("");
  expect(lies).not.toHaveBeenCalled();
});

it("fragt nicht nach, wenn der gefundene Ort so heißt wie eingegeben", async () => {
  const lies = kennt("", "");
  expect(await lageDazu(ort("Koblenz Hbf", "Koblenz Hauptbahnhof"), lies)).toBe("");
  expect(lies).not.toHaveBeenCalled();
});
