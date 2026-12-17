// Holt die Kacheln für den Ausschnitt und hält sie für den laufenden Stand. Der Server rechnet alle takt_s Sekunden
// einen neuen Stand; die Seite fragt kurz nach `naechster` wieder (mit 0 bis 3 Sekunden Streuung, damit nicht alle
// Besucher im selben Augenblick fragen). Dazwischen holt sie nur Kacheln, die beim Verschieben neu ins Bild kommen.

import { kachelnFuer, stufeFuer } from "./kacheln.js";

/** Wie lange die Seite nach einem Fehler wartet, bevor sie es noch einmal versucht, in Millisekunden */
export const NOCHMAL_MS = 5000;

/**
 * Zustand des Laders: "laedt" (noch nichts da), "bereit", "rechnet" (der Server baut gerade seinen ersten Stand),
 * "fehlt" (der Server kennt die Fahrzeuge noch nicht: Version ohne Live-Karte), "fehler" (mit satz).
 */
export class Lader {
  /**
   * hole(adresse, { signal }): wie hole() aus lib/daten.js. stufen: aus /karte/konfig. jetzt(): Millisekunden.
   */
  constructor({ hole, stufen, jetzt = () => Date.now(), streuung = () => Math.random() * 3000 }) {
    this.hole = hole;
    this.stufen = stufen;
    this.jetzt = jetzt;
    this.streuung = streuung;
    /** kachel → Antwort des laufenden Stands */
    this.antworten = new Map();
    this.stand = 0;
    this.naechster = 0;
    this.faellig = 0; // wann der nächste Stand geholt wird
    this.zustand = "laedt";
    this.satz = "";
    this.plan = { stufe: null, kacheln: [] };
  }

  /** Was zu holen ist: die Stufe für den Zoom und ihre Kacheln über dem Ausschnitt [W, S, O, N]. */
  planFuer(rahmen, zoom) {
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
  async lade(rahmen, zoom, { signal } = {}) {
    const plan = this.planFuer(rahmen, zoom);
    const neuerStand = this.istFaellig();
    if (neuerStand) this.antworten.clear();
    const fehlend = plan.kacheln.filter((k) => !this.antworten.has(k));
    const gleicherPlan = plan.kacheln.length === this.plan.kacheln.length && plan.kacheln.every((k, i) => k === this.plan.kacheln[i]);
    this.plan = plan;
    if (!fehlend.length && gleicherPlan && !neuerStand) return null;
    const ergebnisse = await Promise.allSettled(fehlend.map((k) => this.hole("/karte/fahrzeuge/" + k, { signal }).then((daten) => [k, daten])));
    if (signal?.aborted) return null;
    let fehler = null;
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

  #fehler(e) {
    this.faellig = this.jetzt() + NOCHMAL_MS;
    // 404: Dieser Server kennt die Fahrzeuge nicht (älter als 0.11.0); seltener nachfragen
    if (e?.status === 404) { this.zustand = "fehlt"; this.satz = ""; this.faellig = this.jetzt() + 60000; return; }
    // 503: Der Server rechnet seinen ersten Stand oder ist kurz belegt; beides geht von selbst vorbei
    if (e?.status === 503) { this.zustand = "rechnet"; this.satz = ""; return; }
    this.zustand = "fehler";
    this.satz = e?.message || "Die Karte lädt gerade nicht. Versuch es gleich noch einmal.";
  }
}
