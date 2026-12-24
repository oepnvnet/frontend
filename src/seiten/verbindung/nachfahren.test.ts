import { describe, expect, it } from "vitest";
import { fahrtWert, liesFahrt, nachfahrAdresse, nachgefahren } from "./nachfahren.ts";
import { teilweise, vonArt } from "../../lib/testhilfe.ts";

const t = (hm: string) => `2026-12-16T${hm}:00+01:00`;
const ANTWORT = {
  soll: { erreicht: true, ankunft: t("08:35") },
  realistisch: { erreicht: true, ankunft: t("08:56"), gegen_soll_min: 21, abschnitte: [
    { art: "fahrt", linie: "RB5", nummer: "24221", richtung: "Fulda Bahnhof", von: { name: "Kassel Hauptbahnhof" }, nach: { name: "Kassel-Wilhelmshöhe" },
      ab: t("08:11"), soll_ab: t("08:11"), an: t("08:15"), soll_an: t("08:14"),
      halte: [{ name: "Kassel Hauptbahnhof", soll_ab: t("08:11"), ist_ab: t("08:11"), gleis: "8", gleis_ist: "9" }, { name: "Kassel-Wilhelmshöhe", soll_an: t("08:14"), ist_an: t("08:15"), gleis: "7" }] },
    { art: "fuss", dauer_min: 0, von: { name: "Kassel-Wilhelmshöhe" }, nach: { name: "Kassel-Wilhelmshöhe" } },
    { art: "fahrt", linie: "ICE 25", nummer: "", von: { name: "Kassel-Wilhelmshöhe" }, nach: { name: "Göttingen" }, ab: t("08:40"), soll_ab: t("08:36"), an: t("08:56"), soll_an: t("08:54"), halte: [] },
  ] },
};
const text = (teile: [string, ...unknown[]][]) => teile.map(([x]) => x).join("");

describe("Abfahrt nachfahren", () => {
  it("liest und schreibt die Fahrt in der Adresse", () => {
    expect(fahrtWert("2026-12-16", "08:05")).toBe("2026-12-16T08:05");
    expect(liesFahrt("2026-12-16T08:05")).toEqual({ tag: "2026-12-16", ab: "08:05" });
    expect(liesFahrt("2026-12-16T25:05")).toBeNull();
    expect(liesFahrt("")).toBeNull();
    expect(nachfahrAdresse("Kassel Hbf", "Göttingen", { tag: "2026-12-16", ab: "08:05" })).toBe("/reise/einzeln?von=Kassel+Hbf&nach=G%C3%B6ttingen&ab=2026-12-16+08%3A05");
  });

  it("sagt zuerst, wann man ankam, gegen den Plan", () => {
    const n = nachgefahren(teilweise(ANTWORT));
    expect(text(n.satz)).toBe("Laut Plan an 08:35. So kam es: an 08:56, 21 Minuten später.");
    expect(n.satz.at(-2)).toEqual(["21 Minuten später", "schlecht"]);
    expect(text(nachgefahren(teilweise({ soll: ANTWORT.soll, realistisch: { erreicht: false } })).satz)).toBe("Laut Plan an 08:35. So kam es: Das Ziel wurde nicht erreicht.");
  });

  it("zeigt jeden Abschnitt mit Plan und Abweichung, der Zug führt zu seiner Seite", () => {
    const [rb, weg, ice] = nachgefahren(teilweise(ANTWORT)).abschnitte;
    expect(rb).toMatchObject({ linie: "RB5", zug: "/zug/RB5%2024221", von: "Kassel Hauptbahnhof", ab: { zeit: "08:11", plan: "" }, an: { zeit: "08:15", plan: "08:14", spaet: 1 } });
    expect(vonArt(rb, "fahrt").halte[0]).toMatchObject({ name: "Kassel Hauptbahnhof", href: "/ort/Kassel%20Hauptbahnhof", gleis: "9", gleisNeu: true, an: null });
    expect(weg).toEqual({ art: "weg", text: "Umstieg in Kassel-Wilhelmshöhe" });
    expect(ice).toMatchObject({ zug: "", ab: { zeit: "08:40", plan: "08:36", spaet: 4 } });
  });
});
