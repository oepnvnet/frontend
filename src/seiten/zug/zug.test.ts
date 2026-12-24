import { expect, it } from "vitest";
import { zugAuswerten, zugfrage } from "./zug.ts";
import { teilweise, voll } from "../../lib/testhilfe.ts";

// Aus POST /erkunden/abfrage für S19 32005 vom 19.11. bis 16.12.2026, gekürzt
const S19 = {
  halte: 552, mit_echtzeit: 540,
  kacheln: [{ kennzahl: "puenktlichkeit", wert: 71.2 }, { kennzahl: "mittel", wert: 4.5 }, { kennzahl: "ausfall", wert: 0.9 }],
  verlauf: [
    { wert: "2026-12-09", kennzahl: 80, halte: 23, mit_echtzeit: 23 },
    { wert: "2026-12-10", kennzahl: 30, halte: 23, mit_echtzeit: 23 },
    { wert: "2026-12-11", kennzahl: 90, halte: 23, mit_echtzeit: 23 },
  ],
  listen: [
    { dimension: "bahnhof", eintraege: [{ wert: "Köln Hbf", kennzahl: 66.7, halte: 24, wenig_daten: true }, { wert: "Düren, Bf", kennzahl: 58.3, halte: 24, wenig_daten: true }] },
    { dimension: "richtung", eintraege: [{ wert: "Düren, Bf", halte: 552 }] },
  ],
};

it("fragt den Zug über vier Wochen bis gestern", () => {
  const f = zugfrage("S19 32005", new Date("2026-12-17T10:00:00Z"));
  expect(f).toMatchObject({ von: "2026-11-19", bis: "2026-12-16" });
  expect(f.filter).toEqual([{ dimension: "zugnummer", operator: "ist", werte: ["S19 32005"] }]);
});

it("sagt, wie pünktlich der Zug war, und nennt jeden seiner Halte, auch mit wenig Daten", () => {
  const z = voll(zugAuswerten(teilweise(S19), "S19 32005"));
  expect(z.kopf.vorne + z.kopf.zahl + z.kopf.hinten).toBe("S19 32005 war in den letzten vier Wochen bei 7 von 10 Halten pünktlich.");
  expect(z.halte.map((h) => h.name)).toEqual(["Köln Hbf", "Düren, Bf"]);
  expect(z.satz.map(([t]) => t).join("")).toContain("Am unpünktlichsten war er am 10.12.");
  expect(zugAuswerten(teilweise({ halte: 0, kacheln: [] }), "x").leer).toBe(true);
});

it("zeichnet jeden Tag des Zeitraums, auch Tage ohne Fahrt, und jeder Tag führt nach Erkunden", () => {
  const z = voll(zugAuswerten(teilweise({ ...S19, von: "2026-12-09", bis: "2026-12-12" }), "S19 32005"));
  expect(z.reihe.map((r) => [r.zeit, r.wert])).toEqual([["2026-12-09", 80], ["2026-12-10", 30], ["2026-12-11", 90], ["2026-12-12", null]]);
  expect(z.reihe[0].href).toBe("/erkunden?von=2026-12-09&bis=2026-12-09&zugnummer=S19+32005");
});

it("trennt Tage, an denen der Zug ganz ausfiel, von einzelnen Halten", () => {
  const je = { name: "S19 32005", tage: [{ tag: "2026-12-10", ausfaelle: 23 }, { tag: "2026-12-11", ausfaelle: 2 }, { tag: "2026-12-09", ausfaelle: 0 }] };
  const z = voll(zugAuswerten(teilweise({ ...S19, von: "2026-12-09", bis: "2026-12-11" }), "S19 32005", teilweise(je)));
  expect(z.ausfaelle).toEqual(["Fiel an 1 von 3 Tagen ganz aus", "Ließ an 1 von 3 Tagen Halte aus"]);
  expect(z.satz.map(([t]) => t).join("")).toMatch(/^Er fuhr an 2 Tagen und kam im Schnitt [^%]*$/);
  expect(z.reihe.map((r) => [r.ausfall, r.zusatz])).toEqual([[undefined, undefined], [true, undefined], [undefined, "2 von 23 Halten fielen aus"]]);
});
