// Was die Karte über ein Fahrzeug sagt: in Worten, wie man es einem Freund sagt.

import { stufeVerspaetung } from "@oepnvnet/style";
import { pfad } from "../../lib/weg.svelte.js";

/** Zugarten des Servers, die niemand so sagt */
const ARTEN = { "Fernzug sonstige": "Fernzug", "Regionalzug sonstige": "Regionalzug" };
export const artName = (art) => ARTEN[art] ?? art ?? "";

/**
 * Der Name des Betreibers, wie Fahrgäste ihn kennen, oder null. Der Fahrplan nennt manchmal statt des Unternehmens
 * einen Platzhalter oder eine interne Kennung ("AKMasten", "Bus6", "Fahrplan 2022 AST/Rufbus", "nph-Linienbündel 02",
 * "Private nicht im VRN"); die zeigt die Karte nicht. Angehängte Zählnummern ("vlexx1") fallen weg.
 */
export function betreiberName(roh) {
  const n = String(roh ?? "").replace(/_/g, " ").replace(/(?<=[A-Za-zÄÖÜäöüß])\d+$/, "").replace(/\s+/g, " ").trim();
  if (n.length < 2) return null;
  // Gattungswörter statt eines Namens
  if (/^(bus|busse|strasse|straße|bahn|zug|ruftaxi|rufbus|ast|taxi|nahreisezug|fernverkehr|regionalverkehr)$/i.test(n)) return null;
  // Kennungen aus der Planung
  if (/fahrplan \d{4}|linienbündel|nicht im |private vu|übernahme|auftragnehmer|dummy|unbekannt|^test/i.test(n)) return null;
  // Kürzel und Ort zusammengeschrieben ("AKMasten" für einen Betriebshof, "VGBreitenbach")
  if (/^[A-ZÄÖÜ]{2,}[A-ZÄÖÜ][a-zäöüß]{2,}$/.test(n)) return null;
  return n;
}

/** "Dieser Bus", "Diese S-Bahn" … für Sätze über das Fahrzeug */
export function dieses(f) {
  const art = artName(f?.art);
  if (f?.klasse === "bus" || f?.klasse === "sonst") return art === "Fernbus" ? "Dieser Fernbus" : "Dieser Bus";
  if (f?.klasse === "faehre") return "Diese Fähre";
  if (f?.klasse === "sbahn") return "Diese S-Bahn";
  if (art === "U-Bahn") return "Diese U-Bahn";
  if (f?.klasse === "stadtbahn") return art === "Straßenbahn" || !art ? "Diese Straßenbahn" : "Diese Bahn";
  return "Dieser Zug";
}

/** Züge tragen eine Nummer, die Fahrgäste kennen; Busse haben nur eine Nummer im Fahrplan, die niemand braucht. */
export const hatZugnummer = (f) => (f?.klasse === "zug" || f?.klasse === "sbahn") && Boolean(f?.nummer);

/** Was über dem Fahrzeug steht: "ICE 578", "S1", "Bus 132". */
export function name(f) {
  if (!f) return "";
  const linie = String(f.linie ?? "").trim();
  if (hatZugnummer(f) && f.klasse === "zug") {
    // Fernzüge nennt man mit Nummer ("ICE 578"); steht die Art schon als Linie da, kommt die Nummer dazu
    if (!linie || linie === f.art || /^[A-Z]+$/.test(linie)) return `${linie || artName(f.art)} ${f.nummer}`;
    return linie;
  }
  if ((f.klasse === "bus" || f.klasse === "sonst") && /^\d/.test(linie)) return `Bus ${linie}`;
  if (f.klasse === "stadtbahn" && /^\d/.test(linie)) return `${artName(f.art) === "U-Bahn" ? "U" : "Tram "}${linie}`;
  return linie || artName(f.art);
}

/** Minuten aus Sekunden, gerundet; null ohne Zeit. */
export const minuten = (sekunden) => (sekunden == null || !Number.isFinite(sekunden) ? null : Math.round(sekunden / 60));

/** Die Verspätung in Worten und ihre Stufe: { text, stufe }. */
export function verspaetungText(f) {
  if (!f || f.echtzeit === false || f.verspaetung == null) {
    const d = dieses(f), er = d.startsWith("Dieser") ? "er" : "sie";
    return { text: `${d} meldet keine Zeiten. ${er === "er" ? "Er" : "Sie"} steht da, wo ${er} laut Fahrplan wäre.`, stufe: "ohne" };
  }
  const m = minuten(f.verspaetung);
  if (m > 0) return { text: `${m} ${m === 1 ? "Minute" : "Minuten"} später`, stufe: stufeVerspaetung(m) };
  if (m < 0) return { text: `${-m} ${m === -1 ? "Minute" : "Minuten"} früher`, stufe: "gut" };
  return { text: "pünktlich", stufe: "gut" };
}

/** Uhrzeit HH:MM in Deutschland aus Unix-Sekunden. */
export const uhrzeit = (sekunden) => (sekunden == null ? "" : new Date(sekunden * 1000).toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Berlin" }));

/**
 * Die Halte einer Fahrt (Antwort von /karte/fahrzeug), wie die Tafel sie zeigt: Plan, erwartet (nur wenn anders),
 * Stufe der Abweichung, ob er schon vorbei ist, ob er ausfällt. jetzt: Unix-Sekunden.
 */
export function halteliste(detail, jetzt) {
  const halte = detail?.halte ?? [];
  return halte.map((h, i) => {
    const erster = i === 0;
    const plan = erster ? h.ab_soll : h.an_soll ?? h.ab_soll;
    const erwartet = erster ? h.ab : h.an ?? h.ab;
    const aus = h.status === "entfällt";
    const ab = h.ab ?? h.an;
    const abweichung = detail.echtzeit === false || erwartet == null || plan == null ? null : Math.round((erwartet - plan) / 60);
    return {
      id: h.id, name: h.name, plan: uhrzeit(plan), erwartet: abweichung ? uhrzeit(erwartet) : "",
      stufe: aus ? "schlecht" : abweichung == null ? "ohne" : stufeVerspaetung(abweichung), aus,
      vorbei: ab != null && ab <= jetzt,
    };
  });
}

/** Wohin der Verweis unter dem Fahrzeug führt: { href, text } oder null. */
export function verweis(f) {
  if (!f) return null;
  if (hatZugnummer(f)) {
    const zug = `${String(f.linie ?? "").trim() || artName(f.art)} ${f.nummer}`;
    return { href: pfad("zug", zug), text: `Wie pünktlich war ${zug} in den letzten vier Wochen?` };
  }
  if (f.linie && f.betreiber) return { href: pfad("linie", `${f.linie} · ${f.betreiber}`), text: `Wie pünktlich ist ${name(f)} sonst?` };
  return null;
}
