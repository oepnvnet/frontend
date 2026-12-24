import { describe, expect, it } from "vitest";
import { basisAus, basisNachLive, kopf, zaehle } from "./aufzeichnung.ts";
import { LIVE, STAND } from "./beispiel.ts";
import type { Stueck } from "../../lib/typen.ts";

const jetzt = new Date("2026-12-17T10:00:00Z");
const text = (satz: Stueck[]) => satz.map(([t]) => t).join("");

describe("Zähler", () => {
  it("zählt vom Stand aus mit der Rate weiter und rechnet das Alter des Stands mit", () => {
    const basis = basisAus(STAND, 50_000);
    // alter_s 1442,6 s mal 536,18 je Sekunde
    expect(zaehle(basis, 50_000)).toBe(4233233498);
    expect(zaehle(basis, 60_000)).toBe(4233238859);
  });

  it("läuft nie zurück", () => {
    const basis = basisAus(STAND, 0);
    expect(zaehle(basis, 0, 4300000000)).toBe(4300000000);
    // Vor dem Stand zählt er nicht rückwärts
    expect(zaehle(basis, -2_000_000)).toBe(STAND.zeilen_gesamt);
  });

  it("übernimmt nach einer frischen Zählung deren Rate, ohne hinter die Anzeige zurückzufallen", () => {
    const vorn = basisNachLive(LIVE, 1000, 4232800000);
    expect(vorn).toEqual({ zeilen: 4232800000, rate: LIVE.zeilen_je_s, t0: 1000 });
    const hinten = basisNachLive(LIVE, 1000, 4232000000);
    expect(hinten.zeilen).toBe(LIVE.zeilen_gesamt);
    expect(zaehle(hinten, 3000)).toBe(Math.floor(LIVE.zeilen_gesamt + 2 * LIVE.zeilen_je_s));
  });
});

describe("Kopf", () => {
  it("sagt nur, was gesammelt ist, ohne Rate und Zahl der Halte", () => {
    const k = kopf(STAND, jetzt);
    expect(k.seit).toBe("6. Oktober");
    expect(text(k.satz)).toBe("Das sind Fahrpläne, Verspätungen, Ausfälle, Aufzüge und Leihräder.");
    expect(k.satz.filter(([, fett]) => fett).map(([t]) => t)).toEqual([]);
  });

  it("nennt das Jahr, wenn die Aufzeichnung in einem früheren begann", () => {
    expect(kopf(STAND, new Date("2027-01-05T10:00:00Z")).seit).toBe("6. Oktober 2026");
  });

  it("nimmt als Beginn den Tag in deutscher Zeit", () => {
    expect(kopf({ ...STAND, aufzeichnung_ab: "2026-10-05T23:30:00Z" }, jetzt).seit).toBe("6. Oktober");
  });
});
