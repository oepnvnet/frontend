// Holt die Kacheln für den Ausschnitt und hält sie für den laufenden Stand. Der Server rechnet alle takt_s Sekunden
// einen neuen Stand; die Seite fragt kurz nach `naechster` wieder (mit 0 bis 3 Sekunden Streuung, damit nicht alle
// Besucher im selben Augenblick fragen). Dazwischen holt sie nur Kacheln, die beim Verschieben neu ins Bild kommen.

import { kachelnFuer, stufeFuer, type Rahmen } from "./kacheln.ts";
import type { Fahrzeugkachel, Kartenstufe } from "../../lib/antworten.ts";
import type { Holoptionen } from "../../lib/daten.ts";
import type { Serverfehler } from "../../lib/typen.ts";

/** Wie lange die Seite nach einem Fehler wartet, bevor sie es noch einmal versucht, in Millisekunden */
export const NOCHMAL_MS = 5000;

/**
 * Zustand des Laders: "laedt" (noch nichts da), "bereit", "rechnet" (der Server baut gerade seinen ersten Stand),
 * "fehlt" (der Server kennt die Fahrzeuge noch nicht: Version ohne Live-Karte), "fehler" (mit satz).
 */
interface Plan { stufe: Kartenstufe | null; kacheln: string[] }
export type Laderzustand = "laedt" | "bereit" | "rechnet" | "fehlt" | "fehler";
export type HoleKachel = (adresse: `/karte/fahrzeuge/${string}`, optionen?: Holoptionen) => Promise<Fahrzeugkachel>;

export class Lader {
  hole: HoleKachel;
  stufen: Kartenstufe[];
  jetzt: () => number;
  streuung: () => number;
  /** kachel → Antwort des laufenden Stands */
  antworten = new Map<string, Fahrzeugkachel>();
  stand = 0;
  naechster = 0;
  faellig = 0; // wann der nächste Stand geholt wird
  zustand: Laderzustand = "laedt";
  satz = "";
  plan: Plan = { stufe: null, kacheln: [] };

  /**
   * hole(adresse, { signal }): wie hole() aus lib/daten.ts. stufen: aus /karte/konfig. jetzt(): Millisekunden.
   */
  constructor({ hole, stufen, jetzt = () => Date.now(), streuung = () => Math.random() * 3000 }: { hole: HoleKachel; stufen: Kartenstufe[]; jetzt?: () => number; streuung?: () => number }) {
    this.hole = hole;
    this.stufen = stufen;
    this.jetzt = jetzt;
    this.streuung = streuung;
  }

  /** Was zu holen ist: die Stufe für den Zoom und ihre Kacheln über dem Ausschnitt [W, S, O, N]. */
  planFuer(rahmen: Rahmen, zoom: number) {
    const stufe = stufeFuer(zoom, this.stufen);
    return { stufe, kacheln: kachelnFuer(rahmen, stufe.kachel_zoom) };
  }

  /** Ob ein neuer Stand fällig ist. */
  istFaellig() {
    return this.faellig > 0 && this.jetzt() >= this.faellig;
  }

  /**
   * Holt, was für den Ausschnitt fehlt, und gibt zurück, was die Flotte übernehmen soll: { antworten, geladen,
   * neu } oder null, wenn sich nichts geändert hat. Ist ein neuer Stand fällig, werden alle Kacheln neu geholt.
   */
  async lade(rahmen: Rahmen, zoom: number, { signal }: Holoptionen = {}) {
    const plan = this.planFuer(rahmen, zoom);
    const neuerStand = this.istFaellig();
    if (neuerStand) this.antworten.clear();
    const fehlend = plan.kacheln.filter((k) => !this.antworten.has(k));
    const gleicherPlan = plan.kacheln.length === this.plan.kacheln.length && plan.kacheln.every((k, i) => k === this.plan.kacheln[i]);
    this.plan = plan;
    if (!fehlend.length && gleicherPlan && !neuerStand) return null;
    const ergebnisse = await Promise.allSettled(fehlend.map((k) => this.hole(`/karte/fahrzeuge/${k}`, { signal }).then((daten): [string, Fahrzeugkachel] => [k, daten])));
    if (signal?.aborted) return null;
    let fehler: Serverfehler | null = null;
    for (const e of ergebnisse) {
      if (e.status === "fulfilled") this.antworten.set(e.value[0], e.value[1]);
      else fehler ??= e.reason;
    }
    // Alte Kacheln, die nicht mehr zum Plan gehören, fallen weg
    for (const k of this.antworten.keys()) if (!plan.kacheln.includes(k)) this.antworten.delete(k);
    if (fehler && !this.antworten.size) {
      this.#fehler(fehler);
      return null;
    }
    const staende = [...this.antworten.values()].map((d) => d?.naechster ?? 0);
    if (staende.length) {
      this.naechster = Math.max(...staende) * 1000;
      this.stand = Math.max(...[...this.antworten.values()].map((d) => d?.stand ?? 0)) * 1000;
      // Liegt der nächste Stand schon zurück (Uhr der Seite geht vor), nicht in einer Schleife fragen
      this.faellig = Math.max(this.naechster, this.jetzt() + 5000) + this.streuung();
    }
    this.zustand = "bereit";
    this.satz = fehler ? "Ein Teil der Karte fehlt gerade. Er lädt gleich noch einmal." : "";
    if (fehler) this.faellig = this.jetzt() + NOCHMAL_MS;
    return { antworten: plan.kacheln.filter((k) => this.antworten.has(k)).map((kachel) => ({ kachel, daten: this.antworten.get(kachel) })), geladen: plan.kacheln, neu: neuerStand };
  }

  #fehler(e: Serverfehler) {
    this.faellig = this.jetzt() + NOCHMAL_MS;
    // 404: Dieser Server kennt die Fahrzeuge nicht (älter als 0.11.0); seltener nachfragen
    if (e?.status === 404) { this.zustand = "fehlt"; this.satz = ""; this.faellig = this.jetzt() + 60000; return; }
    // 503: Der Server rechnet seinen ersten Stand oder ist kurz belegt; beides geht von selbst vorbei
    if (e?.status === 503) { this.zustand = "rechnet"; this.satz = ""; return; }
    this.zustand = "fehler";
    this.satz = e?.message || "Die Karte lädt gerade nicht. Versuch es gleich noch einmal.";
  }
}
