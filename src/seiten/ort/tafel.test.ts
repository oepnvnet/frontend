import { describe, expect, it, vi } from "vitest";
import { ausfallText, fahrt, fertig, gleisNummer, hatMehr, ladeStunde, mehrText, SEITE, siebe, tafelAdresse, zugName, ZUERST, type Tafelwahl } from "./tafel.ts";
import { teilweise } from "../../lib/testhilfe.ts";
import type { Tafelzeile } from "../../lib/antworten.ts";

// Zeilen aus GET /karte/tafel für Köln Hbf am 16.12.2026, Züge und S-Bahnen, gekürzt
const z = (soll: string, linie: string, nummer: string, richtung: string, mehr: Partial<Tafelzeile> = {}) => ({ soll: `2026-12-16T${soll}:00+01:00`, linie, nummer, richtung, gleis: "10 A-B", status: "planmäßig", verspaetung_min: 0, ...mehr });
const S6_SPAET = z("16:37", "S6", "31607", "Essen Hbf", { ist: "2026-12-16T17:03:00+01:00", verspaetung_min: 26 });
const SEITE_17 = { zeilen: [
  S6_SPAET,
  z("17:00", "S19", "32005", "Düren, Bf", { gleis: "11 B-C", verspaetung_min: 7 }),
  z("17:03", "RB24", "10457", "Euskirchen Bf", { gleis: "6 D-G", gleis_ist: "7 D-G", verspaetung_min: 2 }),
  z("17:05", "RB26", "25430", "Köln Messe/Deutz Bf", { gleis: "1 A-C", verspaetung_min: -2 }),
  z("17:11", "ICE 43", "106", "Hamburg-Altona", { gleis: "5", verspaetung_min: 9 }),
] };
// Die nächste Seite ab 17:11: die verspäteten Züge von vorher stehen wieder darauf
const SEITE_1711 = { zeilen: [
  S6_SPAET,
  z("17:11", "ICE 43", "106", "Hamburg-Altona", { gleis: "5", verspaetung_min: 9 }),
  z("17:14", "ICE 55", "2012", "Dortmund Hbf", { gleis: "4", status: "halt_entfaellt", verspaetung_min: undefined }),
  z("17:48", "S11", "33113", "D-Flughafen Terminal S U", { verspaetung_min: undefined, status: "ohne_echtzeit" }),
  z("18:02", "RE1", "26824", "Aachen, Hbf", { gleis: "9 D-G", verspaetung_min: 5 }),
] };

describe("tafelAdresse", () => {
  it("fragt ab einer Zeit, mit Verkehrsklassen nur bei einer Wahl", () => {
    expect(tafelAdresse({ ort: "Köln Hbf", art: "ab", verkehr: "alle" }, "2026-12-16 17:00"))
      .toBe("/karte/tafel?bahnhof=K%C3%B6ln+Hbf&art=ab&zeit=2026-12-16+17%3A00");
    expect(tafelAdresse({ ort: "Köln Hbf", art: "an", verkehr: "zuege" }, "2026-12-16 17:00")).toContain("&verkehr=zug%2Csbahn");
  });
});

// Ein Server wie die Auskunft: ab `zeit` höchstens SEITE Zeilen nach Plan, vorn die Verspäteten, die noch nicht weg sind
function server(alle: Tafelzeile[]) {
  const min = (t: string) => Date.parse(t) / 60_000;
  return vi.fn(async (adresse: string) => {
    const q = new URL(adresse, "http://x").searchParams, zeit = min(q.get("zeit")!.replace(" ", "T") + ":00+01:00"), klassen = q.get("verkehr")?.split(",");
    return { zeilen: alle.filter((x) => (!klassen || klassen.includes(x.verkehr)) && min(x.soll) + Math.max(0, x.verspaetung_min ?? 0) >= zeit - 2).sort((a, b) => a.soll.localeCompare(b.soll)).slice(0, SEITE) };
  });
}
const zwei = (n: number) => String(n).padStart(2, "0");
const wahl = (verkehr: Tafelwahl["verkehr"]): Tafelwahl => ({ ort: "Hamburg Hbf", art: "ab", verkehr });

describe("ladeStunde", () => {
  // Wie Hamburg Hbf um 17 Uhr: 25 verspätete Busse und S-Bahnen von vorher füllen die erste Seite, dann je Minute ein Bus, eine S-Bahn und alle fünf Minuten ein Zug
  const spaet = Array.from({ length: 25 }, (_, i) => z(`16:${zwei(30 + i)}`, i % 2 ? "112" : "S3", String(i), "Osterbrookplatz", { verkehr: i % 2 ? "bus" : "sbahn", verspaetung_min: 40 }));
  const stunde = Array.from({ length: 60 }, (_, m) => [z(`17:${zwei(m)}`, "5", `b${m}`, "Burgwedel", { verkehr: "bus" }), z(`17:${zwei(m)}`, "S1", `s${m}`, "Wedel", { verkehr: "sbahn" }),
    ...(m % 5 ? [] : [z(`17:${zwei(m)}`, "RE8", `r${m}`, "Lübeck Hbf", { verkehr: "zug" })])]).flat();
  const alle = teilweise<Tafelzeile[]>([...spaet, ...stunde, z("18:01", "RE8", "x", "Lübeck Hbf", { verkehr: "zug" })]);

  it("zeigt die ersten Fahrten einer Stunde, auch wenn Verspätete von vorher eine ganze Seite füllen", async () => {
    const s = await ladeStunde(teilweise(server(alle)), wahl("alle"), "2026-12-16", 17);
    expect(s.zeilen.slice(0, 5).map((x) => `${x.soll.slice(11, 16)} ${x.linie}`).sort()).toEqual(["17:00 5", "17:00 RE8", "17:00 S1", "17:01 5", "17:01 S1"]);
    expect(fertig(s)).toBe(false);
  });

  it("lädt mit `alle` jede Fahrt der Stunde einmal, auch über zwölf Seiten", async () => {
    const hole = server(alle);
    const s = await ladeStunde(teilweise(hole), wahl("alle"), "2026-12-16", 17, { alle: true });
    expect(s.zeilen).toHaveLength(stunde.length);
    expect(fertig(s)).toBe(true);
  });

  it("fragt eine kleine Tafel einmal und lädt später nur den Rest", async () => {
    const klein = server(teilweise(SEITE_17.zeilen.concat(SEITE_1711.zeilen.slice(2)).map((x) => ({ ...x, verkehr: "zug" }))));
    const s = await ladeStunde(teilweise(klein), wahl("zuege"), "2026-12-16", 17);
    expect(klein).toHaveBeenCalledTimes(1);
    expect(s.zeilen.map((x) => x.linie)).toEqual(["S19", "RB24", "RB26", "ICE 43", "ICE 55", "S11"]);
    const hole = server(alle);
    const erst = await ladeStunde(teilweise(hole), wahl("zuege"), "2026-12-16", 17);
    const ganz = await ladeStunde(teilweise(hole), wahl("zuege"), "2026-12-16", 17, { alle: true, stand: erst });
    expect(ganz.zeilen).toHaveLength(72);
    expect(hole.mock.calls.filter(([a]) => a.includes("zeit=2026-12-16+17%3A00"))).toHaveLength(1);
  });
});

describe("siebe", () => {
  it("findet Fahrten nach Linie, Ziel und nächsten Halten, auch ohne Umlaute", () => {
    const zeilen: Tafelzeile[] = teilweise([z("17:01", "ICE 42", "618", "Kiel Hbf", { zug: "ICE 618" }), z("17:02", "5", "1", "Burgwedel", { ueber: ["Hoheluftbrücke"] }), z("17:03", "15", "2", "Lübeck, ZOB")]);
    const namen = (t: string) => siebe(zeilen, t).map((x) => x.linie);
    expect([namen("5"), namen("ice 618"), namen("lubeck"), namen("hoheluft"), namen("")]).toEqual([["5"], ["ICE 42"], ["15"], ["5"], ["ICE 42", "5", "15"]]);
  });
});

describe("Ausfall", () => {
  it("unterscheidet die ganze Fahrt von einem ausgelassenen Halt, vorher und nachher", () => {
    const vorher = new Date("2026-12-16T17:00:00+01:00"), nachher = new Date("2026-12-16T18:00:00+01:00");
    const texte = (status: string) => [vorher, nachher].map((t) => ausfallText({ status, soll: "2026-12-16T17:14:00+01:00" }, t));
    expect([texte("ausgefallen"), texte("halt_entfaellt"), texte("planmäßig")]).toEqual([["fällt aus", "fiel aus"], ["hält hier nicht", "hielt hier nicht"], ["", ""]]);
  });
});

describe("fahrt", () => {
  it("nimmt die Gleisnummer ohne Abschnitte, liefert ganze Uhrzeiten und meldet einen Wechsel", () => {
    expect(gleisNummer("10 A-B")).toBe("10");
    expect(fahrt(teilweise(SEITE_17.zeilen[2]))).toMatchObject({ zeit: "17:03", minute: "03", linie: "RB24", ziel: "Euskirchen Bf", gleis: "6", neuesGleis: "7", verspaetung: 2 });
    expect(fahrt(teilweise(z("17:03", "RB24", "1", "x", { gleis: "6 D-G", gleis_ist: "6" }))).neuesGleis).toBe("");
  });

  it("zählt zu früh als pünktlich und rundet Minuten", () => {
    expect(fahrt(teilweise(SEITE_17.zeilen[3])).verspaetung).toBe(0);
    expect(fahrt(teilweise(z("17:00", "S1", "1", "x", { verspaetung_min: 6.6 }))).verspaetung).toBe(7);
  });

  it("kennt Ausfälle und Fahrten ohne Echtzeit", () => {
    expect(fahrt(teilweise(SEITE_1711.zeilen[2]))).toMatchObject({ ausfall: "hielt hier nicht", verspaetung: 0 });
    // Ohne Meldung weiß niemand, ob die Fahrt pünktlich war: Fahrt sagt dann „ohne Echtzeit“
    expect(fahrt(teilweise(SEITE_1711.zeilen[3]))).toMatchObject({ ausfall: "", verspaetung: null, gleis: "10" });
    expect(fahrt(teilweise({ ...SEITE_17.zeilen[4], zug: "ICE 106", ziel_name: "Hamburg-Altona" }))).toMatchObject({ linie: "ICE 106", ziel: "Hamburg-Altona" });
  });
});

describe("mehr", () => {
  it("bietet alle an, wenn die Stunde mehr hat, als sie zeigt", () => {
    const viele = { zeilen: Array(ZUERST + 1).fill({}), stroeme: [] };
    expect(hatMehr(teilweise(viele))).toBe(true);
    expect(hatMehr(teilweise({ zeilen: [teilweise({})], stroeme: [] }))).toBe(false);
    expect(hatMehr(teilweise({ zeilen: [teilweise({})], stroeme: [{}] }))).toBe(true);
    expect(mehrText(teilweise(viele), 17, "ab", false)).toBe("Alle 9 Abfahrten um 17 Uhr");
    expect(mehrText(teilweise({ zeilen: [], stroeme: [{}] }), 17, "an", false)).toBe("Alle Ankünfte um 17 Uhr");
    expect(mehrText(teilweise(viele), 17, "ab", true)).toBe("Weniger zeigen");
  });
});

describe("zugName", () => {
  it("nennt den Zug so, wie der Server ihn kennt, damit die Fahrt zu seiner Seite führt", () => {
    expect(zugName(z("17:00", "S19", "32005", "Düren, Bf"))).toBe("S19 32005");
    expect(zugName({ linie: "Bus 106", nummer: "" })).toBe("");
  });
});

