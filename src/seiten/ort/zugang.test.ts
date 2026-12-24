import { describe, expect, it } from "vitest";
import { bahnsteige, dauer, gleiseAus, stundenDesTags, zugangSatz } from "./zugang.ts";
import { teilweise } from "../../lib/testhilfe.ts";
import type { Anlagentyp } from "../../lib/antworten.ts";

// Aus POST /muster/anlagen und /muster/bahnsteige am 16.12.2026, gekürzt
const anlage = (typ: Anlagentyp, beschreibung: string, zuletzt = "an", ausfall_stunden = 0, ausfaelle = 0) => ({ typ, beschreibung, zuletzt, ausfall_stunden, ausfaelle });
const steig = (gleise: string[], stufenfrei = "true") => ({ gleise, stufenfrei });

const DUISBURG = {
  bahnhof: "Duisburg Hbf", gefunden: true,
  typen: [{ typ: "Aufzug", mehrzahl: "Aufzüge", gesamt: 3, mit_ausfall: 1, ausfall_stunden: 24 }, { typ: "Rolltreppe", mehrzahl: "Rolltreppen", gesamt: 3, mit_ausfall: 2, ausfall_stunden: 28.9 }],
  anlagen: [
    anlage("Aufzug", "zu Gleis 3/4 Abschnitt B/C", "aus", 24),
    anlage("Rolltreppe", "Bstg.2 Gleis 3-4 Verknüpfung", "aus", 24),
    anlage("Rolltreppe", "Bstg.3 Gleis 5-6 Verknüpfung", "an", 4.9, 1),
    anlage("Aufzug", "zu Gleis 1/2 Abschnitt B/C"),
    anlage("Aufzug", "zu Gleis 5/6 Abschnitt B/C"),
    anlage("Rolltreppe", "FAHRTREPPEN BSTG.6 GLEIS 12-13"),
  ],
};
const DUISBURG_STEIGE = { gefunden: true, steige: [steig(["1", "2"]), steig(["3", "4"]), steig(["5", "6"]), steig(["8", "9"]), steig(["12", "13"])] };

const KOELN = {
  gefunden: true,
  typen: [{ typ: "Aufzug", mehrzahl: "Aufzüge", gesamt: 7, mit_ausfall: 0, ausfall_stunden: 0 }, { typ: "Rolltreppe", mehrzahl: "Rolltreppen", gesamt: 13, mit_ausfall: 0, ausfall_stunden: 0 }],
  anlagen: [anlage("Aufzug", "Lastenaufzug Gleis 1"), anlage("Aufzug", "zu Gleis 1"), anlage("Rolltreppe", "zu Gleis 10/11(S-Bahn)aufwärts")],
};

const FRANKFURT = {
  gefunden: true,
  typen: [{ typ: "Aufzug", mehrzahl: "Aufzüge", gesamt: 9, mit_ausfall: 0, ausfall_stunden: 0 }, { typ: "Rolltreppe", mehrzahl: "Rolltreppen", gesamt: 42, mit_ausfall: 16, ausfall_stunden: 139.2 }],
  anlagen: [
    anlage("Rolltreppe", "zu Gleis 101/102 (S-Bahn)", "aus", 24),
    anlage("Rolltreppe", "zu Gleis 101/102 (S-Bahn)", "aus", 9.17, 2),
    anlage("Rolltreppe", "B2-Ebene zu Gl. 101/102 S-Bahn", "an", 0.67, 1),
    anlage("Rolltreppe", "zu Gleis 101/102 (S-Bahn)"),
    anlage("Aufzug", "Querbahnsteig <-> Gl.101/102"),
    anlage("Rolltreppe", "von EG zu UG", "aus", 24),
    anlage("Rolltreppe", "B-Ebene <-> Kaiserstraße"),
  ],
};
const FRANKFURT_STEIGE = { gefunden: true, steige: [steig(["1", "1a"]), steig(["2", "3"]), steig(["101", "102"])] };

describe("gleiseAus", () => {
  it("liest die Gleise aus den Schreibweisen der Quelle", () => {
    expect(gleiseAus("zu Gleis 8/9")).toEqual(["8", "9"]);
    expect(gleiseAus("BSTG. 3 - GL.4/5/104/105")).toEqual(["4", "5", "104", "105"]);
    expect(gleiseAus("Bstg.2 Gleis 3-4 Verknüpfung")).toEqual(["3", "4"]);
    expect(gleiseAus("von Gleis 11/12 zu Gleis 1")).toEqual(["11", "12", "1"]);
    expect(gleiseAus("B2-Ebene zu Gl. 101/102 S-Bahn")).toEqual(["101", "102"]);
    expect(gleiseAus("S-Bahnsteig Gleise 1a/2")).toEqual(["1a", "2"]);
    expect(gleiseAus("von EG zu UG")).toEqual([]);
    expect(gleiseAus("zu U-Bahn Gleis")).toEqual([]);
  });
});

describe("bahnsteige", () => {
  it("ordnet Anlagen ihren Bahnsteigen zu und lässt Bahnsteige ohne Anlagen weg", () => {
    const z = bahnsteige(teilweise(DUISBURG), teilweise(DUISBURG_STEIGE));
    expect(z.map((x) => x.name)).toEqual(["1/2", "3/4", "5/6", "12/13"]);
    expect(z[1]).toMatchObject({ stufe: "schlecht", text: "Aufzug und Rolltreppe den ganzen Tag außer Betrieb" });
    expect(z[1].aufzug).toMatchObject({ stufe: "schlecht", ganz: true });
    expect(z[2]).toMatchObject({ stufe: "zaeh", text: "Rolltreppe 5 Stunden außer Betrieb" });
    expect(z[2].aufzug!.stufe).toBe("gut");
    expect(z[0]).toMatchObject({ stufe: "gut", text: "", rolltreppe: null });
  });

  it("zählt Lastenaufzüge nicht und sammelt Anlagen ohne Gleis unter „weitere“", () => {
    const z = bahnsteige(teilweise(FRANKFURT), teilweise(FRANKFURT_STEIGE));
    expect(z.map((x) => x.name)).toEqual(["101/102", "weitere"]);
    expect(z[0].rolltreppe).toMatchObject({ stufe: "zaeh", still: 3, zahl: 4 });
    expect(z[0].text).toBe("3 von 4 Rolltreppen außer Betrieb, 1 davon den ganzen Tag");
    expect(z[1].rolltreppe!.text).toBe("1 von 2 Rolltreppen den ganzen Tag außer Betrieb");
    expect(bahnsteige(teilweise(KOELN), null).map((x) => x.name)).toEqual(["1", "10/11"]);
  });

  it("nennt mehrere Ausfälle einer Anlage", () => {
    const z = bahnsteige({ anlagen: [teilweise(anlage("Aufzug", "zu Gleis 2/3", "an", 50 / 60, 2))] }, null);
    expect(z[0].text).toBe("Aufzug zweimal ausgefallen, zusammen 50 Minuten");
  });

  it("zeigt Bahnsteige nur über Stufen auch ohne Anlagen", () => {
    const z = bahnsteige({ anlagen: [] }, { gefunden: true, steige: [teilweise(steig(["1"])), teilweise(steig(["2"], "false"))] });
    expect(z).toEqual([expect.objectContaining({ name: "2", text: "nur über Stufen", stufe: "zaeh" })]);
  });
});

describe("zugangSatz", () => {
  it("nennt zuerst Gleise, zu denen den ganzen Tag nichts fuhr", () => {
    expect(zugangSatz(teilweise(DUISBURG), bahnsteige(teilweise(DUISBURG), teilweise(DUISBURG_STEIGE)), "gestern")).toBe("Zu Gleis 3/4 fuhr gestern weder Aufzug noch Rolltreppe.");
    const nurAufzug = { ...DUISBURG, anlagen: DUISBURG.anlagen.filter((a) => a.beschreibung !== "Bstg.2 Gleis 3-4 Verknüpfung") };
    expect(zugangSatz(teilweise(nurAufzug), bahnsteige(teilweise(nurAufzug), teilweise(DUISBURG_STEIGE)), "am 3. Dezember")).toBe("Zu Gleis 3/4 fuhr am 3. Dezember kein Aufzug.");
  });

  it("zählt sonst, was zeitweise stillstand, oder sagt, dass alles lief", () => {
    expect(zugangSatz(teilweise(FRANKFURT), bahnsteige(teilweise(FRANKFURT), teilweise(FRANKFURT_STEIGE)), "gestern")).toBe("Gestern standen 16 der 51 Aufzüge und Rolltreppen zeitweise still.");
    expect(zugangSatz(teilweise(KOELN), bahnsteige(teilweise(KOELN), null), "heute")).toBe("Heute liefen alle 7 Aufzüge und 13 Rolltreppen durchgehend.");
    const einer = { gefunden: true, typen: [{ typ: "Aufzug", mehrzahl: "Aufzüge", gesamt: 1, mit_ausfall: 0 }, { typ: "Rolltreppe", mehrzahl: "Rolltreppen", gesamt: 0, mit_ausfall: 0 }], anlagen: [anlage("Aufzug", "zu Gleis 2/3")] };
    expect(zugangSatz(teilweise(einer), bahnsteige(teilweise(einer), null), "gestern")).toBe("Gestern lief der Aufzug durchgehend.");
  });

  it("schweigt ohne Anlagen", () => {
    expect(zugangSatz({ gefunden: false, typen: [] }, [], "gestern")).toBeNull();
  });
});

describe("dauer", () => {
  it("sagt Minuten und Stunden in Worten", () => {
    expect(dauer(0.4)).toBe("24 Minuten");
    expect(dauer(1.2)).toBe("eine Stunde");
    expect(dauer(4.9)).toBe("5 Stunden");
  });

  it("rechnet heute nur die Stunden bis zum Ende der Messung", () => {
    expect(stundenDesTags("2026-12-16", "2026-12-16T23:00:00Z", false)).toBe(24);
    expect(stundenDesTags("2026-12-17", "2026-12-17T09:00:00Z", true)).toBe(10);
  });
});
