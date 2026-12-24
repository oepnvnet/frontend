import { describe, expect, it } from "vitest";
import { abfahrten } from "./abfahrten.ts";
import { KOELN, SONNTAG } from "./beispiel.ts";
import { grundlage } from "./saetze.ts";
import { ausfallSatz, gruppen, kopf, ordne, streifen, umstiegKlappte, umstiegText, verpasstText, wenigeTage, zeileSatz, zeileZahlen } from "./rangliste.ts";
import { teilweise } from "../../lib/testhilfe.ts";
import type { Reisezeiten } from "../../lib/antworten.ts";

const F = { vonH: 6, bisH: 9 };
const text = (teile: [string, ...unknown[]][]) => teile.map(([t]) => t).join("");
const TAGE3 = ["2026-12-14", "2026-12-15", "2026-12-16"];

// Eine Abfahrtszeit über die Tage: je Tag Minuten später am Ziel (null: nicht angekommen); { riss } macht den Tag zu einem
// mit verpasstem Anschluss in Köln Messe/Deutz Bf
type Spaeter = number | null | { riss?: boolean; mehr: number | null };
type Reiseabfahrt = Reisezeiten["abfahrten"][number];
const abfahrt = (zug: string, linie: string, soll: number, mehr: Spaeter[], mitUmstieg = false): Reiseabfahrt => ({
  ab: zug.slice(0, 3) + String(Math.floor(Number(zug.slice(3)) / 15) * 15).padStart(2, "0"),
  fahrten: mehr.map((m, i) => {
    const riss = m !== null && typeof m === "object";
    const spaet = riss ? m.mehr : m;
    const ist = spaet == null ? null : soll + spaet + (Number(zug.slice(3)) % 15);
    return { tag: TAGE3[i] ?? `2026-12-${14 + i}`, zug_ab: zug, linie, soll_min: soll + (Number(zug.slice(3)) % 15), ist_min: ist, umstiege: mitUmstieg ? 1 : 0, gerissen: riss,
      ...(riss ? { riss: "Köln Messe/Deutz Bf" } : {}),
      ...(mitUmstieg ? { abschnitte: [
        { linie: linie.split(" → ")[0], von: "Köln Hbf", nach: "Köln Messe/Deutz Bf", soll_ab: zug, soll_an: zug, ist_ab: zug, ist_an: zug, ausfall: false },
        { linie: linie.split(" → ")[1], von: "Köln Messe/Deutz Bf", nach: "Koblenz Hbf", soll_ab: zug, soll_an: zug, ist_ab: zug, ist_an: zug, ausfall: false },
      ] } : {}) };
  }),
});
const antwort = (...abf: Reiseabfahrt[]) => ({ tagesart: "werktag" as const, tage: TAGE3, von: { name: "Köln Hbf" }, nach: { name: "Koblenz Hbf" }, abfahrten: abf });
const reihe = (a: ReturnType<typeof antwort>) => ordne(abfahrten(a)).map((z) => z.ab);

describe("Rangfolge", () => {
  it("ordnet nach pünktlichen Tagen, dann nach der üblichen, dann nach der spätesten Verspätung, dann nach der Abfahrt", () => {
    const a = antwort(
      abfahrt("06:03", "RE8", 96, [13, 20, 48]), // 0 von 3
      abfahrt("06:32", "RE5", 69, [1, 4, 5]), // 3 von 3, meist +4
      abfahrt("07:53", "ICE 91", 55, [0, 0, 1]), // 3 von 3, meist +0
      abfahrt("08:03", "RE8", 97, [0, 3, 7]), // 2 von 3
      abfahrt("08:32", "RE5", 70, [2, 4, 4]), // 3 von 3, meist +4 wie 06:32, aber höchstens +4
      abfahrt("08:47", "RE5", 70, [2, 4, 4]), // genau wie 08:32: die frühere Abfahrt zuerst
    );
    expect(reihe(a)).toEqual(["07:53", "08:32", "08:47", "06:32", "08:03", "06:03"]);
  });

  it("stellt fünf von fünf Tagen vor drei von drei und sagt, wo Zeiten fehlen", () => {
    const tage = ["2026-12-17", "2026-12-18", "2026-12-21", "2026-12-22", "2026-12-23"];
    const fahrten = (zug: string, linie: string, mehr: (number | null)[]) => ({ ab: zug, fahrten: tage.map((tag, i) => ({ tag, zug_ab: zug, linie, soll_min: 10, ist_min: mehr[i] == null ? null : 10 + mehr[i]!, umstiege: 0, gerissen: false, ohne_echtzeit: mehr[i] == null })) });
    const a = { tagesart: "werktag" as const, tage, von: { name: "Alexanderplatz" }, nach: { name: "Zoo" }, abfahrten: [fahrten("06:00", "RE1", [0, null, 0, null, 0]), fahrten("06:15", "S5", [1, 1, 2, 1, 1])] };
    const zeilen = abfahrten(a);
    const k = kopf(zeilen, a, F);
    expect(k.beste).toEqual(["06:15 S5"]);
    expect(k.warum).toBe("Damit kamst du an allen 5 Werktagen pünktlich und ohne Umstieg in Zoo an.");
    expect(text(zeileSatz(zeilen[0], "werktag"))).toBe("Immer wie geplant um 06:10 da. Für 2 Werktage fehlen die Zeiten.");
    expect(kopf(zeilen.slice(0, 1), a, F).warum).toBe("Damit kamst du an allen 3 Werktagen mit gemeldeten Zeiten pünktlich und ohne Umstieg in Zoo an.");
  });

  it("nimmt bei sonst gleichen Abfahrten die ohne Umstieg zuerst", () => {
    const a = antwort(abfahrt("06:15", "RB24 → RE5", 86, [1, 2, 3], true), abfahrt("06:32", "RE5", 69, [1, 2, 3]));
    expect(reihe(a)).toEqual(["06:32", "06:15"]);
  });

  it("stellt eine Abfahrt mit verpasstem Anschluss hinter alle ohne, auch wenn sie öfter pünktlich war", () => {
    const a = antwort(
      abfahrt("06:15", "RB24 → RE5", 86, [1, { mehr: 4 }, 3], true), // 3 von 3, aber einmal Anschluss verpasst
      abfahrt("06:53", "IC 55", 55, [2, 11, 24]), // 1 von 3, kein Anschluss
    );
    expect(reihe(a)).toEqual(["06:53", "06:15"]);
    expect(kopf(abfahrten(a), teilweise(a), F).beste).toEqual(["06:53 IC 55"]);
  });

  it("stellt Züge, die an weniger als der Hälfte der Tage fuhren, hinter gleich pünktliche und empfiehlt sie nicht", () => {
    const zeilen = abfahrten(KOELN);
    expect(ordne(zeilen).map((z) => z.schluessel)).toEqual(["06:32 RE5", "06:15 RB24", "06:01 S19", "06:07 S11", "06:53 IC 55", "06:03 RE8"]);
    const ohne = { ...KOELN, abfahrten: KOELN.abfahrten.filter((x) => !["06:15", "06:30"].includes(x.ab)) };
    expect(kopf(abfahrten(ohne), ohne, F).beste).toEqual(["06:53 IC 55"]);
  });
});

describe("Gruppen", () => {
  it("teilt in verlässlich, meist pünktlich und oft zu spät oder Anschluss verpasst", () => {
    const a = antwort(
      abfahrt("06:32", "RE5", 69, [1, 4, 5]),
      abfahrt("08:03", "RE8", 97, [0, 3, 7]),
      abfahrt("06:03", "RE8", 96, [13, 20, 48]),
      abfahrt("06:15", "RB24 → RE5", 86, [1, { mehr: 30 }, 3], true),
    );
    const g = gruppen(abfahrten(a), 3, "werktag");
    expect(g.map((x) => [x.titel, x.zeilen.map((z) => z.ab)])).toEqual([
      ["Verlässlich: an allen 3 Werktagen pünktlich", ["06:32"]],
      ["Meist pünktlich", ["08:03"]],
      ["Oft zu spät oder Anschluss verpasst", ["06:03", "06:15"]],
    ]);
    // Ohne mittlere Gruppe und ohne verpassten Anschluss heißt die letzte nur „Oft zu spät“
    const b = antwort(abfahrt("06:32", "RE5", 69, [1, 4, 5]), abfahrt("06:03", "RE8", 96, [13, 20, 48]));
    expect(gruppen(abfahrten(b), 3, "werktag").map((x) => x.titel)).toEqual(["Verlässlich: an allen 3 Werktagen pünktlich", "Oft zu spät"]);
  });
});

describe("Überschrift", () => {
  it("nennt die zwei verlässlichsten mit Linie und warum", () => {
    const a = antwort(abfahrt("06:32", "RE5", 69, [1, 4, 5]), abfahrt("07:53", "ICE 91", 55, [0, 0, 1]), abfahrt("06:03", "RE8", 96, [13, 20, 48]));
    const k = kopf(abfahrten(a), teilweise(a), F);
    expect(k.art).toBe("beste");
    expect(text(k.teile)).toBe("Am verlässlichsten fährst du um 07:53 mit dem ICE oder um 06:32 mit dem RE5.");
    expect(k.teile[1]).toEqual(["07:53", "gut"]);
    expect(k.warum).toBe("Mit beiden kamst du an allen 3 Werktagen pünktlich und ohne Umstieg in Koblenz Hbf an.");
    expect(k.beste).toEqual(["07:53 ICE 91", "06:32 RE5"]);
  });

  it("nennt nur eine, wenn die zweite seltener pünktlich war, mit Artikel je Linie", () => {
    const a = antwort(abfahrt("06:15", "RB24 → S11", 86, [1, 2, 3], true), abfahrt("08:03", "RE8", 97, [0, 3, 7]));
    const k = kopf(abfahrten(a), teilweise(a), F);
    expect(text(k.teile)).toBe("Am verlässlichsten fährst du um 06:15 mit der RB24 und der S11.");
    expect(k.warum).toBe("Damit kamst du an allen 3 Werktagen pünktlich in Koblenz Hbf an.");
    const b = antwort(abfahrt("08:03", "RE8", 97, [0, 3, 7]), abfahrt("09:03", "Bus 8", 30, [9, 3, 7]));
    expect(kopf(abfahrten(b), teilweise(b), F).warum).toBe("Damit kamst du an 2 von 3 Werktagen pünktlich und ohne Umstieg in Koblenz Hbf an.");
  });

  it("nennt bei zu wenigen Tagen keine Abfahrt und sagt, wenn keine fuhr oder ankam", () => {
    const zwei = { ...antwort(abfahrt("06:32", "RE5", 69, [1, 4])), tage: TAGE3.slice(0, 2) };
    expect(kopf(abfahrten(zwei), teilweise(zwei), F)).toMatchObject({ art: "wenige", beste: [], teile: [["Bisher gibt es erst Daten von 2 Werktagen.", ""]] });
    const leer = antwort({ ab: "03:00", fahrten: TAGE3.map((tag) => ({ tag, soll_min: null, ist_min: null, umstiege: 0, gerissen: false })) });
    expect(text(kopf(abfahrten(leer), teilweise(leer), { vonH: 3, bisH: 6 }).teile)).toBe("Zwischen 3 und 6 Uhr fährt an keinem Werktag eine Verbindung von Köln Hbf nach Koblenz Hbf.");
    const nie = antwort(abfahrt("06:32", "RE5", 69, [null, null, null]));
    expect(kopf(abfahrten(nie), teilweise(nie), F)).toMatchObject({ art: "keine", teile: [["Laut Plan gibt es Verbindungen, aber an keinem Werktag kam eine davon in Koblenz Hbf an.", ""]] });
  });
});

describe("Hinweis auf wenige Tage", () => {
  it("nennt die Tage, solange es weniger als zehn sind", () => {
    expect(wenigeTage(teilweise(antwort()))).toBe("Grundlage sind bisher 3 Werktage (14. bis 16. Dezember). Mit mehr Werktagen wird die Antwort sicherer.");
    expect(wenigeTage(SONNTAG)).toBe("Grundlage sind bisher 3 Sonntage (29. November bis 13. Dezember). Mit mehr Sonntagen wird die Antwort sicherer.");
    expect(wenigeTage({ tagesart: "samstag", tage: ["2026-12-12"] })).toBe("Grundlage ist bisher ein Samstag (12. Dezember). Mit mehr Samstagen wird die Antwort sicherer.");
    expect(wenigeTage(KOELN)).toBe("");
  });

  it("nennt die Grundlage hinter „So wurde gerechnet“", () => {
    expect(grundlage(KOELN)).toBe("Grundlage sind 13 Werktage vom 30. November bis 16. Dezember, von Köln Hbf nach Koblenz Hauptbahnhof.");
    expect(grundlage({ tage: [] })).toBe("");
  });
});

describe("Satz je Zeile", () => {
  const zeile = (mehr: Spaeter[], soll = 69, zug = "06:32") => abfahrten(antwort(abfahrt(zug, "RE5", soll, mehr)))[0];

  it("sagt, wann sie meist ankam und wie spät höchstens, je nach Fall", () => {
    // 06:32 + 69 min = 07:41 laut Plan
    expect(text(zeileSatz(zeile([0, 0, 0]), "werktag"))).toBe("Jeden Werktag wie geplant um 07:41 da.");
    expect(text(zeileSatz(zeile([0, 0, 3]), "werktag"))).toBe("Meist wie geplant um 07:41 da, nie später als 07:44.");
    expect(text(zeileSatz(zeile([1, 4, 5]), "werktag"))).toBe("Meist 07:45 da statt 07:41, nie später als 07:46.");
    const weit = zeileSatz(zeile([10, 11, 31]), "werktag");
    expect(text(weit)).toBe("Meist 07:52 da statt 07:41, spätestens 08:12.");
    expect(weit.at(-2)).toEqual(["08:12", "schlecht"]);
    expect(weit[1]).toEqual(["07:52", "fett"]);
    expect(text(zeileSatz(zeile([4, 6, null]), "werktag"))).toBe("Meist 07:46 da statt 07:41, nie später als 07:47, an einem Werktag gar nicht.");
    expect(text(zeileSatz(zeile([null, null, null]), "werktag"))).toBe("An keinem Werktag angekommen.");
  });

  it("nennt rechts die pünktlichen Tage und die Verspätung", () => {
    expect(zeileZahlen(zeile([0, 0, 1]))).toEqual({ anzahl: "3 von 3 pünktlich", spanne: "wie geplant" });
    expect(zeileZahlen(zeile([1, 4, 5]))).toEqual({ anzahl: "3 von 3 pünktlich", spanne: "+4 min" });
    expect(zeileZahlen(zeile([10, 11, 31]))).toEqual({ anzahl: "0 von 3 pünktlich", spanne: "+11 bis +31 min" });
    expect(zeileZahlen(zeile([null, null, null]))).toEqual({ anzahl: "0 von 3 pünktlich", spanne: "nicht angekommen" });
  });

  it("nennt den Umstieg, ob er klappte, und einen verpassten Anschluss für sich", () => {
    const gut = abfahrten(antwort(abfahrt("06:15", "RB24 → RE5", 86, [1, 2, 3], true)))[0];
    expect(umstiegText(gut)).toBe("1 Umstieg in Köln Messe/Deutz Bf");
    expect(umstiegKlappte(gut, "werktag")).toBe("hat an allen 3 Werktagen geklappt");
    expect(verpasstText(gut, "werktag")).toBe("");
    const riss = abfahrten(antwort(abfahrt("08:15", "RB24 → RE5", 86, [8, { mehr: 19 }, { mehr: 49 }], true)))[0];
    expect(umstiegKlappte(riss, "werktag")).toBe("");
    expect(verpasstText(riss, "werktag")).toBe("Anschluss in Köln Messe/Deutz Bf an 2 von 3 Werktagen verpasst");
    expect(umstiegText(abfahrten(antwort(abfahrt("06:32", "RE5", 69, [0, 0, 0])))[0])).toBe("");
    // Fuhr der erste Zug an einem Tag zu früh ab, ging es anders weiter: dann klappte der Umstieg nicht an allen Tagen
    const frueh = antwort(abfahrt("06:15", "RB24 → RE5", 86, [1, 2, 3], true));
    Object.assign(frueh.abfahrten[0].fahrten[0], { gerissen: true, riss: "Köln Hbf" });
    const z = abfahrten(frueh)[0];
    expect(z.verpasst).toBe(0);
    expect(umstiegKlappte(z, "werktag")).toBe("");
    expect(streifen(z)[0].titel).toBe("Mo 14.12.: 07:42 da, 1 Minute später, mit einer anderen Verbindung");
  });
});

describe("Tagestreifen", () => {
  it("gibt jedem Tag Ankunft und Zustand wie die Tafel: pünktlich, bis 9 Minuten etwas später, ab 10 spät", () => {
    const z = abfahrten(antwort(abfahrt("06:32", "RE5", 69, [0, 1, 9, 10, null, -2])))[0];
    const s = streifen(z, (tag, ab) => `/verbindung?fahrt=${tag}T${ab}`);
    expect(s.map((t) => [t.name, t.zeit, t.text, t.zustand])).toEqual([
      ["Mo 14.12.", "07:41", "pünktlich", "gut"],
      ["Di 15.12.", "07:42", "+1 min", "zaeh"],
      ["Mi 16.12.", "07:50", "+9 min", "zaeh"],
      ["Do 17.12.", "07:51", "+10 min", "schlecht"],
      ["Fr 18.12.", "–", "nicht da", "schlecht"],
      ["Sa 19.12.", "07:39", "pünktlich", "gut"],
    ]);
    expect(s[0]).toMatchObject({ kurz: "Mo", href: "/verbindung?fahrt=2026-12-14T06:32", titel: "Mo 14.12.: 07:41 da, pünktlich" });
    expect(s[3].titel).toBe("Do 17.12.: 07:51 da, 10 Minuten später");
  });

  it("zeigt einen verpassten Anschluss und Tage ohne gemeldete Zeiten", () => {
    const a = antwort(abfahrt("08:15", "RB24 → RE5", 86, [8, { mehr: 19 }, 2], true));
    a.abfahrten[0].fahrten[2] = { ...a.abfahrten[0].fahrten[2], ist_min: null, ohne_echtzeit: true };
    const s = streifen(abfahrten(a)[0]);
    expect(s.map((t) => t.zustand)).toEqual(["zaeh", "verpasst", "ohne"]);
    expect(s[1]).toMatchObject({ zeit: "10:00", text: "verpasst", titel: "Di 15.12.: Anschluss in Köln Messe/Deutz Bf verpasst, erst 10:00 da, 19 Minuten später" });
    expect(s[2]).toMatchObject({ text: "ohne Zeiten", zeit: "–" });
  });

  it("sagt je Tag und in der Zeile, welcher Zug ausfiel", () => {
    const a = antwort(abfahrt("08:15", "RB24 → RE5", 86, [2, { mehr: 25 }, { mehr: 0 }], true));
    for (const i of [1, 2]) a.abfahrten[0].fahrten[i].abschnitte![1].ausfall = true;
    const [z] = abfahrten(a), s = streifen(z);
    expect(s.map((t) => t.text)).toEqual(["+2 min", "fiel aus", "fiel aus"]);
    expect(s.slice(1).map((t) => t.zustand)).toEqual(["ausfall", "ausfall"]);
    expect(s[1].titel).toBe("Di 15.12.: RE5 fiel aus, erst 10:06 da, 25 Minuten später");
    expect(s[2].titel).toBe("Mi 16.12.: RE5 fiel aus, mit einer anderen Verbindung pünktlich um 09:41 da");
    expect(ausfallSatz(z, "werktag")).toBe("RE5 fiel an 2 von 3 Werktagen aus");
    expect(verpasstText(z, "werktag")).toBe("");
  });
});
