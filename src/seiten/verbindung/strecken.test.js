import { describe, expect, it } from "vitest";
import { gemerkt, HOECHSTENS, lies, merke, vergiss } from "./strecken.js";

const speicher = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }; };
const f = (von, nach = "Göttingen") => ({ von, nach, tage: "werktag", vonH: 6, bisH: 9 });

describe("Meine Strecken", () => {
  it("merkt eine Strecke einmal, die neueste zuerst, und vergisst sie wieder", () => {
    const s = speicher();
    expect(merke(f("Kassel Hbf"), s)).toBe("");
    expect(merke(f("Fulda"), s)).toBe("");
    expect(merke(f("Kassel Hbf"), s)).toBe("");
    expect(lies(s).map((x) => x.von)).toEqual(["Fulda", "Kassel Hbf"]);
    expect(gemerkt(f("Fulda"), s)).toBe(true);
    vergiss(f("Fulda"), s);
    expect(lies(s).map((x) => x.von)).toEqual(["Kassel Hbf"]);
  });

  it("nimmt höchstens HOECHSTENS und sagt warum", () => {
    const s = speicher();
    for (let i = 0; i < HOECHSTENS; i++) merke(f(`Ort ${i}`), s);
    expect(merke(f("noch einer"), s)).toContain("Erst eine entfernen");
  });

  it("übersteht kaputten oder gesperrten Speicher", () => {
    expect(lies({ getItem: () => "{kaputt" })).toEqual([]);
    expect(lies({ getItem: () => { throw new Error("gesperrt"); } })).toEqual([]);
    expect(merke(f("A"), { getItem: () => null, setItem: () => { throw new Error("voll"); } })).toContain("kein Speichern");
  });
});
