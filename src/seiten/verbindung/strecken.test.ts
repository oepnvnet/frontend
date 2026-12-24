import { describe, expect, it } from "vitest";
import { gemerkt, HOECHSTENS, lies, merke, vergiss } from "./strecken.ts";
import { teilweise } from "../../lib/testhilfe.ts";
import type { Reisefrage } from "./frage.ts";

const speicher = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); } }; };
const f = (von: string, nach = "Göttingen"): Reisefrage => ({ von, nach, tage: "werktag", vonH: 6, bisH: 9 });

describe("Meine Strecken", () => {
  it("merkt eine Strecke einmal, die neueste zuerst, und vergisst sie wieder", () => {
    const s = speicher();
    expect(merke(teilweise(f("Kassel Hbf")), s)).toBe("");
    expect(merke(teilweise(f("Fulda")), s)).toBe("");
    expect(merke(teilweise(f("Kassel Hbf")), s)).toBe("");
    expect(lies(s).map((x) => x.von)).toEqual(["Fulda", "Kassel Hbf"]);
    expect(gemerkt(teilweise(f("Fulda")), s)).toBe(true);
    vergiss(teilweise(f("Fulda")), s);
    expect(lies(s).map((x) => x.von)).toEqual(["Kassel Hbf"]);
  });

  it("nimmt höchstens HOECHSTENS und sagt warum", () => {
    const s = speicher();
    for (let i = 0; i < HOECHSTENS; i++) merke(teilweise(f(`Ort ${i}`)), s);
    expect(merke(teilweise(f("noch einer")), s)).toContain("Entfern erst eine");
  });

  it("übersteht kaputten oder gesperrten Speicher", () => {
    expect(lies(teilweise({ getItem: () => "{kaputt" }))).toEqual([]);
    expect(lies(teilweise({ getItem: () => { throw new Error("gesperrt"); } }))).toEqual([]);
    expect(merke(teilweise(f("A")), { getItem: () => null, setItem: () => { throw new Error("voll"); } })).toContain("kein Speichern");
  });
});
