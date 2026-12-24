import { describe, expect, it } from "vitest";
import { STUFEN, dekodiere, kachelnFuer, kodiere, mercatorX, mercatorY, stufeFuer, verlaufZuGrob } from "./kacheln.ts";
import { Flotte, stufeNummer } from "./flotte.ts";
import { Lader } from "./lader.ts";
import { VERKEHR, ansichtAus, frageAus } from "./adresse.ts";
import { suchgruppen } from "./suche.ts";
import { betreiberName, fahrtAusfall, halteliste, name, verspaetungText, verweis } from "./worte.ts";
import { pfad } from "../../lib/weg.svelte.ts";
import { teilweise } from "../../lib/testhilfe.ts";
import type { Fahrzeughalt, Fahrzeugkachel } from "../../lib/antworten.ts";
import type { Rahmen } from "./kacheln.ts";
import type { HoleKachel } from "./lader.ts";
import type { Suchort } from "./suche.ts";

// Eine echte Kachelantwort (Server 0.11.0, Kachel 10/541/329, 17.12.2026), gekürzt auf einen Bus
const T = 1797531780;
const KACHEL = (): Fahrzeugkachel => teilweise({
  stand: T, naechster: T + 30, takt_s: 30, kachel: [10, 541, 329],
  fahrzeuge: [{
    id: "20261217-2t9q0qptci2fc", linie: "8110", nummer: "1100038", art: "Bus", klasse: "bus", ziel: "Bf. Bad Oldesloe (ZOB)", betreiber: "AKMasten",
    echtzeit: true, verspaetung: 0, lon: 10.36919, lat: 53.80838, ende: false,
    beine: [{ von: "de:01062:80092::800352_G", nach: "de:01062:91827::820271", ab_soll: T, ab: T, an_soll: T + 60, an: T + 60, weg: "s28es.28vp" }],
  }],
  zellen: [],
  halte: { "de:01062:80092::800352_G": { name: "Bad Oldesloe, Königstraße", lon: 10.36919, lat: 53.80839 } },
  wege: { "s28es.28vp": { punkte: "kmlgImfh~@uAeBkAgD{DoRs@uB", art: "strasse" } },
});

describe("kacheln", () => {
  it("wählt die Stufe nach dem Zoom wie der Vertrag: unter 8 nur Züge in z5, ab 11 alles in z10", () => {
    expect(stufeFuer(6).kachel_zoom).toBe(5);
    expect(stufeFuer(8).kachel_zoom).toBe(8);
    expect(stufeFuer(10.9).kachel_zoom).toBe(8);
    expect(stufeFuer(11).kachel_zoom).toBe(10);
    expect(stufeFuer(11).klassen).toContain("bus");
    expect(stufeFuer(7.9, STUFEN).klassen).toEqual(["zug"]);
  });

  it("holt die Kacheln über dem Ausschnitt mit einer Kachel Rand, die Mitte zuerst", () => {
    // Nördlich von Hamburg bei Zoom 12: eine z10-Kachel; die Kachel des Busses aus der echten Antwort ist 10/541/329
    expect(kachelnFuer([10.369, 53.808, 10.37, 53.809], 10, 0)).toEqual(["10/541/329"]);
    const k = kachelnFuer([9.9, 53.6, 10.0, 53.65], 10);
    expect(kachelnFuer([9.9, 53.6, 10.0, 53.65], 10, 0)).toEqual(["10/540/330"]);
    expect(k[0]).toBe("10/540/330");
    expect(k).toHaveLength(9);
    expect(new Set(k).size).toBe(9);
    // Ganz Deutschland in z5: höchstens ein paar Kacheln
    expect(kachelnFuer([5.6, 47.2, 15.3, 55.1], 5, 0).length).toBeLessThanOrEqual(6);
  });

  it("liest die kodierte Linie des Servers in Fahrtrichtung", () => {
    const p = dekodiere(KACHEL().wege["s28es.28vp"].punkte);
    expect(p!.length).toBe(10);
    expect(p![0]).toBeCloseTo(mercatorX(10.36919), 6);
    expect(p![1]).toBeCloseTo(mercatorY(53.8083), 5);
    expect(dekodiere(kodiere([[10, 53], [10.01, 53.02]]))!.length).toBe(4);
    expect(dekodiere("")).toBeNull();
    expect(dekodiere("~")).toBeNull();
  });
});

describe("Verlauf der gewählten Fahrt", () => {
  it("holt ihn neu, wenn jemand von einem gröberen Zoom näher heranzoomt", () => {
    // Bus 8110 bei Bad Oldesloe, 17.12.2026: bei Zoom 10 geholt bis 29 m neben der Straße, ab 11 bis 5 m
    expect(verlaufZuGrob(10, 16)).toBe(true);
    expect(verlaufZuGrob(6, 8.6)).toBe(true);
    // Feiner wird es ab Zoom 12 nicht mehr; weiter weg braucht keinen neuen
    expect(verlaufZuGrob(12, 16)).toBe(false);
    expect(verlaufZuGrob(14, 10)).toBe(false);
    expect(verlaufZuGrob(10, 10.4)).toBe(false);
    expect(verlaufZuGrob(null, 16)).toBe(false);
  });
});

describe("Flotte", () => {
  it("übernimmt Fahrzeuge aus den Kacheln und rechnet ihre Lage auf ihrem Weg", () => {
    const fl = new Flotte();
    fl.uebernehme([{ kachel: "10/541/329", daten: KACHEL() }], T * 1000);
    expect(fl.anzahl).toBe(1);
    const f = fl.fahrzeuge.get("20261217-2t9q0qptci2fc");
    fl.rechne(T * 1000);
    // Zur Abfahrt am Anfang des Wegs
    expect(f!.x).toBeCloseTo(mercatorX(10.36919), 6);
    fl.rechne(T * 1000 + 60000);
    const w = fl.wege.get("s28es.28vp")!.punkte;
    expect(f!.x).toBeCloseTo(w.at(-2)!, 9);
    expect(f!.y).toBeCloseTo(w.at(-1)!, 9);
    expect(Number.isFinite(fl.lage[0]) && Number.isFinite(fl.lage[1])).toBe(true);
  });

  it("fährt einen Weg mit Tempo nach seiner Tabelle und einen ohne wie bisher", () => {
    const mit = KACHEL();
    mit.wege["s28es.28vp"].tempo = [120, 30, 300, 50];
    const fl = new Flotte();
    const bein = () => fl.fahrzeuge.get("20261217-2t9q0qptci2fc")!.beine[0];
    fl.uebernehme([{ kachel: "k", daten: mit }], T * 1000);
    // Die Tabelle entsteht erst, wenn das Fahrzeug den Abschnitt fährt
    expect(bein().profil).toBe(undefined);
    fl.rechne(T * 1000 + 10000);
    const tabelle = bein().profil;
    expect(tabelle).toBeInstanceOf(Float32Array);
    // Gleicher Weg in der nächsten Antwort: dieselbe Tabelle, nicht neu gerechnet
    fl.uebernehme([{ kachel: "k", daten: mit }], (T + 20) * 1000);
    fl.rechne(T * 1000 + 21000);
    expect(bein().profil).toBe(tabelle);
    // Der Server nennt kein Tempo mehr (ältere Streckendatei): wieder ohne Tabelle
    fl.uebernehme([{ kachel: "k", daten: KACHEL() }], (T + 30) * 1000);
    fl.rechne(T * 1000 + 31000);
    expect(bein().profil).toBe(null);
  });
  it("führt dasselbe Fahrzeug aus zwei Kacheln einmal", () => {
    const fl = new Flotte();
    fl.uebernehme([{ kachel: "10/541/329", daten: KACHEL() }, { kachel: "10/541/330", daten: KACHEL() }], T * 1000);
    expect(fl.anzahl).toBe(1);
  });

  it("blendet ein Fahrzeug aus, das in seiner Kachel nicht mehr kommt, und lässt Fahrzeuge außerhalb des Bilds fallen", () => {
    const fl = new Flotte();
    fl.uebernehme([{ kachel: "10/541/329", daten: KACHEL() }], T * 1000);
    const leer = { ...KACHEL(), stand: T + 30, fahrzeuge: [] };
    fl.uebernehme([{ kachel: "10/541/329", daten: leer }], (T + 30) * 1000);
    expect(fl.fahrzeuge.get("20261217-2t9q0qptci2fc")!.geht).toBe((T + 30) * 1000);
    fl.rechne((T + 31) * 1000);
    expect(fl.anzahl).toBe(0);
    // Kachel nicht mehr im Bild: sofort weg
    const fl2 = new Flotte();
    fl2.uebernehme([{ kachel: "10/541/329", daten: KACHEL() }], T * 1000);
    fl2.uebernehme([], (T + 30) * 1000, ["10/600/300"]);
    expect(fl2.anzahl).toBe(0);
  });

  it("setzt die Bewegung fort, wenn der nächste Stand den folgenden Abschnitt nennt", () => {
    const fl = new Flotte();
    fl.uebernehme([{ kachel: "k", daten: KACHEL() }], T * 1000);
    fl.rechne((T + 50) * 1000);
    const f = fl.fahrzeuge.get("20261217-2t9q0qptci2fc");
    const vorher = f!.bewegung.gezeigt;
    const weiter = KACHEL();
    weiter.stand = T + 30;
    weiter.fahrzeuge[0].beine = [
      { ...weiter.fahrzeuge[0].beine[0] },
      { von: "de:01062:91827::820271", nach: "x", ab_soll: T + 70, ab: T + 70, an_soll: T + 130, an: T + 130, weg: "s28es.28vp" },
    ];
    fl.uebernehme([{ kachel: "k", daten: weiter }], (T + 50) * 1000);
    expect(f!.beine.map((b) => b.nr)).toEqual([0, 1]);
    fl.rechne((T + 100) * 1000);
    expect(f!.bewegung.gezeigt).toBeGreaterThan(vorher!);
    expect(f!.bewegung.gezeigt).toBeGreaterThan(1);
  });

  it("färbt nach Verspätung wie die Tafel und ohne Echtzeit als Ring", () => {
    expect(stufeNummer(0)).toBe(0);
    expect(stufeNummer(240)).toBe(1);
    expect(stufeNummer(600)).toBe(2);
    expect(stufeNummer(null)).toBe(3);
    expect(stufeNummer(0, false)).toBe(3);
  });

  it("findet das Fahrzeug unter einem Klick und nichts daneben", () => {
    const fl = new Flotte();
    fl.uebernehme([{ kachel: "k", daten: KACHEL() }], T * 1000);
    fl.rechne(T * 1000);
    const f = fl.fahrzeuge.get("20261217-2t9q0qptci2fc");
    expect(fl.naechstes(f!.x + 1e-7, f!.y, 1e-6)?.id).toBe(f!.id);
    expect(fl.naechstes(f!.x + 1e-4, f!.y, 1e-6)).toBeNull();
    expect(fl.nahe(f!.x, f!.y, 1e-6).map((x) => x.id)).toEqual([f!.id]);
  });

  it("rechnet bei vielen Fahrzeugen nur einen Teil je Bild und hält alle Lagen gültig", () => {
    const fl = new Flotte();
    const d = KACHEL();
    const vorlage = d.fahrzeuge[0];
    d.fahrzeuge = Array.from({ length: 20000 }, (_, i) => ({ ...vorlage, id: "f" + i }));
    fl.uebernehme([{ kachel: "k", daten: d }], T * 1000);
    fl.rechne(T * 1000);
    expect(fl.rechne(T * 1000 + 16, { budgetMs: 1 })).toBeLessThan(20000);
    // Nach ein paar Bildern ist jedes Fahrzeug einmal gerechnet worden
    for (let k = 0; k < 400; k++) fl.rechne(T * 1000 + 32 + k, { budgetMs: 1 });
    for (let i = 0; i < 20000 * 3; i += 3) if (!Number.isFinite(fl.lage[i])) throw new Error("Lage " + i / 3 + " fehlt");
  });
});

describe("Lader", () => {
  const antworten = (status?: number): HoleKachel => async (adresse) => {
    if (status) throw Object.assign(new Error("Fehler " + status), { status });
    return { ...KACHEL(), kachel: adresse.split("/").slice(-3).map(Number) as [number, number, number] };
  };
  const rahmen: Rahmen = [9.9, 53.6, 10.0, 53.65];

  it("holt beim ersten Mal alle Kacheln und danach nur neue", async () => {
    const gefragt: string[] = [];
    const l = new Lader({ hole: async (a) => { gefragt.push(a); return KACHEL(); }, stufen: STUFEN, jetzt: () => T * 1000, streuung: () => 0 });
    const e = await l.lade(rahmen, 12);
    expect(e!.antworten).toHaveLength(9);
    expect(gefragt[0]).toBe("/karte/fahrzeuge/10/540/330");
    expect(await l.lade(rahmen, 12)).toBeNull();
    expect(gefragt).toHaveLength(9);
    await l.lade([10.2, 53.6, 10.3, 53.65], 12);
    expect(gefragt.length).toBeGreaterThan(9);
    expect(gefragt.length).toBeLessThan(18);
  });

  it("fragt erst nach dem nächsten Stand wieder, mit Streuung", async () => {
    let jetzt = T * 1000;
    const l = new Lader({ hole: antworten(), stufen: STUFEN, jetzt: () => jetzt, streuung: () => 2000 });
    await l.lade(rahmen, 12);
    jetzt = (T + 30) * 1000 + 1000;
    expect(l.istFaellig()).toBe(false);
    jetzt = (T + 30) * 1000 + 2000;
    expect(l.istFaellig()).toBe(true);
    const e = await l.lade(rahmen, 12);
    expect(e!.neu).toBe(true);
    expect(e!.antworten).toHaveLength(9);
  });

  it("nennt den Zustand: 404 heißt noch nicht da, 503 rechnet noch, sonst den Fehler", async () => {
    for (const [status, zustand] of [[404, "fehlt"], [503, "rechnet"], [500, "fehler"]] as const) {
      const l = new Lader({ hole: antworten(status), stufen: STUFEN, jetzt: () => T * 1000 });
      expect(await l.lade(rahmen, 12)).toBeNull();
      expect(l.zustand).toBe(zustand);
      expect(l.faellig).toBeGreaterThan(T * 1000); // versucht es von selbst wieder
    }
  });
});

describe("Adresse", () => {
  it("liest Mitte, Zoom, Wahl und Fahrzeug lesbar aus der Adresse", () => {
    expect(ansichtAus({ mitte: "53.5511,9.9937", zoom: "12.5", verkehr: "bus", fahrzeug: "20261217-2t9q0qptci2fc" }))
      .toMatchObject({ mitte: [9.9937, 53.5511], zoom: 12.5, verkehr: "bus", fahrzeug: "20261217-2t9q0qptci2fc", halt: null, linie: null });
    expect(ansichtAus({ mitte: "kaputt", zoom: "99", verkehr: "rakete", fahrzeug: "<x>" })).toMatchObject({ mitte: null, zoom: null, verkehr: "alle", fahrzeug: null });
  });

  it("schreibt eine Adresse ohne JSON, ohne Vorgaben und in fester Reihenfolge", () => {
    const frage = frageAus({ lon: 9.99371234, lat: 53.55112345, zoom: 12.456, verkehr: "bus", fahrzeug: "20261217-2t9q0qptci2fc" });
    expect(pfad("karte", frage)).toBe("/karte?mitte=53.55112%2C9.99371&zoom=12.5&verkehr=bus&fahrzeug=20261217-2t9q0qptci2fc");
    expect(pfad("karte", frageAus({ lon: 10, lat: 51, zoom: 5.3, verschoben: false }))).toBe("/karte");
    expect(VERKEHR.map((v) => v.wert)).toEqual(["alle", "zug", "sbahn", "stadtbahn", "bus"]);
  });
});

describe("Suche", () => {
  const orte: Suchort[] = [["Hamburg", 10, 53.55, 1900000], ["Hameln", 9.36, 52.1, 57000], ["Bad Hamm", 7, 51, 5000]];
  it("findet Orte überall, Halte und Linien aus dem Geladenen", () => {
    const fl = new Flotte();
    fl.uebernehme([{ kachel: "k", daten: KACHEL() }], T * 1000);
    expect(suchgruppen("ham", { orte }).map((g) => g.name)).toEqual(["Orte"]);
    expect(suchgruppen("ham", { orte })[0].eintraege.map((e) => e.name)).toEqual(["Hamburg", "Hameln", "Bad Hamm"]);
    const g = suchgruppen("8110", { orte, halte: fl.halte, fahrzeuge: fl.fahrzeuge });
    expect(g[0].eintraege[0]).toMatchObject({ name: "Bus 8110", zusatz: "nach Bf. Bad Oldesloe (ZOB)", wert: "fahrzeug\n20261217-2t9q0qptci2fc" });
    expect(suchgruppen("königstr", { halte: fl.halte })[0].eintraege[0].name).toBe("Bad Oldesloe, Königstraße");
    expect(suchgruppen("h", { orte })).toEqual([]);
  });

  it("findet Namen auch ohne Umlaute getippt", () => {
    const orte: Suchort[] = [["Köln", 6.96, 50.94, 1084000], ["Königswinter", 7.19, 50.67, 41000], ["Neuenkirchen", 7.37, 52.24, 14000]];
    const namen = (t: string) => suchgruppen(t, { orte })[0]?.eintraege.map((e) => e.name) ?? [];
    expect([namen("koeln"), namen("koln"), namen("köln"), namen("neuenk")]).toEqual([["Köln"], ["Köln"], ["Köln"], ["Neuenkirchen"]]);
  });
});

describe("Betreiber", () => {
  it("nennt Unternehmen, aber keine Platzhalter und Kennungen aus dem Fahrplan", () => {
    for (const n of ["Hochbahn Bus", "DB Regio AG Nord", "Autokraft Kiel GmbH", "üstra Hannoversche Verkehrsbetriebe AG", "OVAG", "HADAG-ZVU", "FlixBus-de"]) expect(betreiberName(n)).toBe(n);
    // gesehen in den Kacheln vom 17.12.2026
    for (const n of ["AKMasten", "VGBreitenbach", "Bus6", "Bus8", "Strasse", "Nahreisezug", "Fahrplan 2022 AST/Rufbus", "nph-Linienbündel 02", "Private nicht im VRN", "Bus Region (Private VU)", "Busübernahme OVPS", "Weser-Ems-Bus Auftragnehmerleistung von Wilmering", "", null]) {
      expect(betreiberName(n), String(n)).toBeNull();
    }
    expect(betreiberName("vlexx1")).toBe("vlexx");
    expect(betreiberName("DB Regio Bus Mitte GmbH1")).toBe("DB Regio Bus Mitte GmbH");
    expect(betreiberName("VKP_Hamburg")).toBe("VKP Hamburg");
  });
});

describe("Worte", () => {
  it("nennt Züge mit Nummer, Busse ohne die Fahrplannummer", () => {
    expect(name({ klasse: "zug", art: "ICE", linie: "ICE", nummer: "578" })).toBe("ICE 578");
    expect(name({ klasse: "zug", art: "RE", linie: "RE5", nummer: "10512" })).toBe("RE5");
    expect(name({ klasse: "bus", art: "Bus", linie: "8110", nummer: "1100038" })).toBe("Bus 8110");
    expect(verweis({ klasse: "bus", linie: "8110", nummer: "1100038", betreiber: "AKMasten" })!.href).toBe(pfad("linie", "8110 · AKMasten"));
    expect(verweis({ klasse: "zug", art: "ICE", linie: "ICE", nummer: "578" })).toEqual({ href: "/zug/ICE%20578", text: "Wie pünktlich war ICE 578 in den letzten vier Wochen?" });
  });

  it("sagt die Verspätung in Worten", () => {
    expect(verspaetungText({ echtzeit: true, verspaetung: 0 })).toEqual({ text: "pünktlich", stufe: "gut" });
    expect(verspaetungText({ echtzeit: true, verspaetung: 61 })).toEqual({ text: "1 Minute später", stufe: "zaeh" });
    expect(verspaetungText({ echtzeit: true, verspaetung: 720 })).toEqual({ text: "12 Minuten später", stufe: "schlecht" });
    expect(verspaetungText({ klasse: "sbahn", echtzeit: false, verspaetung: null }).text).toBe("Diese S-Bahn meldet keine Zeiten. Sie steht da, wo sie laut Fahrplan wäre.");
    expect(verspaetungText({ klasse: "bus", echtzeit: false }).text).toBe("Dieser Bus meldet keine Zeiten. Er steht da, wo er laut Fahrplan wäre.");
  });

  it("listet die Halte mit Plan, erwarteter Zeit nur bei Abweichung, vorbei und ausgefallen", () => {
    const h = (id: string, an_soll: number, an: number | null, status = "planmäßig") => ({ id, name: id, an_soll, an, ab_soll: an_soll, ab: an, status });
    const liste = halteliste({ echtzeit: true, halte: [teilweise(h("A", T, T)), teilweise(h("B", T + 600, T + 840)), teilweise(h("C", T + 1200, null, "entfällt")), teilweise(h("D", T + 1800, T + 1800))] }, T + 60);
    expect(liste.map((x) => [x.name, x.erwartet !== "", x.stufe, x.vorbei, x.aus])).toEqual([
      ["A", false, "gut", true, false], ["B", true, "zaeh", false, false], ["C", false, "schlecht", false, true], ["D", false, "gut", false, false],
    ]);
  });

  it("lässt einen ausgelassenen Halt hinter sich, sobald die Fahrt an einem späteren war", () => {
    const h = (id: string, an: number | null, plan: number) => teilweise<Fahrzeughalt>({ id, name: id, an_soll: plan, an, ab_soll: plan, ab: an, status: an == null ? "entfällt" : "planmäßig" });
    const halte = [h("A", T, T), h("B", null, T + 60), h("C", T + 120, T + 120), h("D", null, T + 180), h("E", T + 240, T + 240)];
    expect(halteliste({ echtzeit: true, halte }, T + 130).map((x) => x.vorbei)).toEqual([true, true, true, false, false]);
  });

  it("nennt eine ausgefallene Fahrt so und zählt ihre Halte nach Plan", () => {
    const halte = [0, 600].map((s) => teilweise<Fahrzeughalt>({ id: "h" + s, name: "H", an_soll: T + s, an: null, ab_soll: T + s, ab: null, status: "entfällt" }));
    expect([T, T + 700].map((t) => fahrtAusfall({ ausgefallen: true, halte }, t))).toEqual(["fällt aus", "fiel aus"]);
    expect(fahrtAusfall({ ausgefallen: false, halte }, T)).toBe("");
    expect(halteliste({ echtzeit: true, halte }, T + 60).map((x) => x.vorbei)).toEqual([true, false]);
  });
});
