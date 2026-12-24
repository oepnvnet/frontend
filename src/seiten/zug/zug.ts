// Ein Zug über die letzten vier Wochen, aus POST /erkunden/abfrage mit dem Zug (Dimension zugnummer) als Bedingung.

import { prozent, stufeVonZehn } from "@oepnvnet/style";
import { pfad } from "../../lib/weg.svelte.ts";
import { zugGesagt } from "../../lib/zuege.ts";
import { gegenPlan, tag, vonZehn, zahl, zehntel } from "../../lib/zeit.ts";
import type { Ranglistenort, Verlaufswert } from "@oepnvnet/style";
import type { Eintrag, Erkundet, Zugverlauf } from "../../lib/antworten.ts";
import type { Kopfsatz, Stueck } from "../../lib/typen.ts";

/** So viele Tage blickt die Seite zurück, bis gestern. */
export const TAGE = 28;

/** Die Frage an /erkunden/abfrage für einen Zug: Pünktlichkeit je Tag und je Halt. */
export function zugfrage(name: string, jetzt = new Date()) {
  return {
    kennzahl: "puenktlichkeit", toleranz_min: 5, von: tag(-TAGE, jetzt), bis: tag(-1, jetzt), verlauf: true,
    filter: [{ dimension: "zugnummer", operator: "ist", werte: [name] }],
    kacheln: ["puenktlichkeit", "mittel", "ausfall", "halte"],
    listen: [{ dimension: "bahnhof", anzahl: 80, reihenfolge: "meiste" }, { dimension: "richtung", anzahl: 3, reihenfolge: "meiste" }],
  };
}

const kachel = (d: Erkundet | null | undefined, k: string) => d?.kacheln?.find((x) => x.kennzahl === k)?.wert ?? null;
const kurz = (t: string) => new Date(t + "T12:00:00Z").toLocaleDateString("de-DE", { day: "numeric", month: "numeric", timeZone: "UTC" });

const hatKennzahl = (e: Eintrag): e is Eintrag & { kennzahl: number } => e.kennzahl != null;

interface Zugauswertung {
  leer: false; kopf: Kopfsatz & { von: number }; satz: Stueck[]; halte: Ranglistenort[]; richtung: string; tage: number; reihe: Verlaufswert[]; ausfaelle: string[];
}

/**
 * Was die Seite über den Zug sagt: { leer } ohne Halte mit Echtzeit, sonst { kopf: { vorne, zahl, hinten, stufe, von },
 * satz: [[text, fett]], halte: [{ name, anteil }] für die Rangliste, richtung, tage, ausfaelle: [„Fiel an 1 von 7 Tagen ganz aus“,
 * „Ließ an 2 von 7 Tagen Halte aus“] }. je: die Antwort von GET /zug mit den Ausfällen je Tag; ohne sie nennt der Satz
 * nur den Anteil der ausgefallenen Halte.
 */
export function zugAuswerten(d: Erkundet | null | undefined, name: string, je?: Zugverlauf | null): { leer: true } | Zugauswertung {
  const anteil = kachel(d, "puenktlichkeit");
  if (!d?.halte || anteil == null) return { leer: true };
  const n = vonZehn(anteil);
  const tage = (d.verlauf ?? []).filter(hatKennzahl).filter((v) => v.mit_echtzeit > 0);
  // Je Tag: ob der Zug ganz ausfiel oder nur an einzelnen Halten
  const aus = new Map((je?.tage ?? []).filter((t) => t.ausfaelle > 0).map((t) => [t.tag, t.ausfaelle]));
  const ausfall = (v: Eintrag) => { const n = aus.get(String(v.wert).slice(0, 10)) ?? 0; return { halte: n, ganz: n > 0 && n >= v.halte }; };
  const gefahren = tage.filter((v) => !ausfall(v).ganz);
  const ganz = tage.length - gefahren.length, teils = gefahren.filter((v) => ausfall(v).halte).length;
  const von = `von ${zahl(tage.length)} ${tage.length === 1 ? "Tag" : "Tagen"}`;
  const ausfaelle = [ganz && `Fiel an ${zahl(ganz)} ${von} ganz aus`, teils && `Ließ an ${zahl(teils)} ${von} Halte aus`].filter((t) => !!t) as string[];
  const satz: Stueck[] = [[`Er fuhr an ${gefahren.length === 1 ? "einem Tag" : `${zahl(gefahren.length)} Tagen`}`]];
  const mittel = kachel(d, "mittel"), anteilAus = kachel(d, "ausfall");
  if (mittel != null) satz.push([" und kam im Schnitt "], [gegenPlan(mittel)[0], true], [` ${gegenPlan(mittel)[1]}`]);
  satz.push(["."]);
  if (!ausfaelle.length && anteilAus! >= 0.5) satz.push([" Bei "], [prozent(anteilAus!, 1), true], [" der Halte fiel er aus."]);
  const schlechtester = gefahren.length > 1 ? gefahren.reduce((a, b) => (b.kennzahl < a.kennzahl ? b : a)) : null;
  if (schlechtester && schlechtester.kennzahl < anteil - 10) {
    satz.push([" Am unpünktlichsten war er am "], [kurz(schlechtester.wert.slice(0, 10)), true], [`: nur ${prozent(schlechtester.kennzahl)} der Halte pünktlich.`]);
  }
  const halte = (d.listen?.find((l) => l.dimension === "bahnhof")?.eintraege ?? [])
    // Ein einzelner Zug hält an einem Halt höchstens einmal am Tag: „wenig Daten“ (unter 200 Halten) gilt hier immer
    .filter(hatKennzahl)
    .map((e) => ({ name: e.wert, anteil: e.kennzahl }));
  const richtung = d.listen?.find((l) => l.dimension === "richtung")?.eintraege?.[0]?.wert ?? "";
  // Jeder Tag des Zeitraums eine Säule, auch ohne Fahrt; jeder Tag führt nach Erkunden mit dem Zug
  const jeTag = new Map((d.verlauf ?? []).map((v) => [String(v.wert).slice(0, 10), v]));
  const reihe: Verlaufswert[] = [];
  if (d.von && d.bis) {
    for (let t = Date.parse(d.von + "T12:00:00Z"); t <= Date.parse(d.bis + "T12:00:00Z"); t += 864e5) {
      const zeit = new Date(t).toISOString().slice(0, 10);
      const v = jeTag.get(zeit), a = v && ausfall(v);
      reihe.push({ zeit, wert: v && v.mit_echtzeit > 0 ? v.kennzahl : null, href: pfad("erkunden", { von: zeit, bis: zeit, zugnummer: name }),
        ...(a?.ganz ? { ausfall: true } : a?.halte ? { zusatz: `${a.halte} von ${v!.halte} Halten fielen aus` } : {}) });
    }
  }
  return {
    leer: false,
    kopf: { vorne: `${je?.zug || zugGesagt(name)} war in den letzten vier Wochen bei `, zahl: zehntel(anteil), hinten: " Halten pünktlich.", stufe: stufeVonZehn(n), von: n },
    satz, halte, richtung, tage: tage.length, reihe, ausfaelle,
  };
}
