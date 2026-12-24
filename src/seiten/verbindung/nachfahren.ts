// Eine Abfahrt an einem Tag nachfahren: GET /reise/einzeln. Der Server fährt die Reise nach dem Plan (soll) und so, wie
// sie mit dem Wissen der jeweiligen Minute gelaufen wäre (realistisch). Die Seite zeigt zuerst, wann man ankam, dann
// jeden Abschnitt mit seinen Halten.

import { pfad, type Frage } from "../../lib/weg.svelte.ts";
import { zahl } from "../../lib/zeit.ts";
import { zugTitel } from "../../lib/zuege.ts";
import { zugDerReise } from "./abfahrten.ts";
import type { Reise, Reisestueck } from "../../lib/antworten.ts";
import type { Stufenstueck } from "../../lib/typen.ts";

const FAHRT = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})$/;

/** Ein Tag und eine Abfahrtszeit „08:05“. */
export interface Fahrtwahl { tag: string; ab: string }

/** Der Wert in der Adresse: „2026-12-16T08:05“. */
export const fahrtWert = (tag: string, ab: string) => `${tag}T${ab}`;

/** Liest den Wert aus der Adresse: { tag, ab } oder null. */
export function liesFahrt(w: Frage[string] | null): Fahrtwahl | null {
  const m = FAHRT.exec(String(w ?? ""));
  return m && Number(m[2]) < 24 && Number(m[3]) < 60 ? { tag: m[1], ab: `${m[2]}:${m[3]}` } : null;
}

/** Die Adresse beim Server. */
export const nachfahrAdresse = (von: string, nach: string, { tag, ab }: Fahrtwahl) => `/reise/einzeln?${new URLSearchParams({ von, nach, ab: `${tag} ${ab}` })}` as const;

const hm = (iso: string | undefined) => (iso ? iso.slice(11, 16) : "");
const minuten = (ist: string | undefined, soll: string | undefined) => (ist && soll ? Math.round((Date.parse(ist) - Date.parse(soll)) / 60000) : 0);
const mehr = (n: number) => (n === 1 ? "eine Minute" : `${zahl(n)} Minuten`);

interface Planzeit { zeit: string; plan: string; spaet: number }
interface Halt { name: string; href: string; an: Planzeit | null; ab: Planzeit | null; gleis: string; gleisNeu: boolean; entfiel: boolean }
export type Abschnitt = { art: "weg"; text: string } | {
  /** Ein Zug, mit dem man fahren wollte und der nicht kam. was: „fiel aus“, „hielt nicht in Köln Hbf“ */
  art: "ausfall"; zeit: string; linie: string; zug: string; von: string; nach: string; was: string;
} | {
  art: "fahrt"; linie: string; zug: string; richtung: string; betreiber: string; von: string; nach: string; ab: Planzeit; an: Planzeit; ausgefallen: boolean; hieltNicht: string; echtzeit: boolean; halte: Halt[];
};

/** Eine Zeit mit Plan: { zeit, plan } – plan nur, wenn sie abweicht; spaet: Minuten über Plan. */
const zeit = (ist: string | undefined, soll: string | undefined): Planzeit => {
  const z = hm(ist || soll);
  return { zeit: z, plan: soll && hm(soll) !== z ? hm(soll) : "", spaet: minuten(ist, soll) };
};

/** Die Seite des Zugs: Linie und Nummer, wie der Server ihn kennt; "" ohne Nummer. */
const zugSeite = (a: Pick<Reisestueck, "linie" | "nummer">) => (a.linie && a.nummer ? pfad("zug", `${a.linie} ${a.nummer}`) : "");

/**
 * Was die Seite zeigt: { satz: [[text, stufe]], abschnitte, hinweise }. satz: Plan gegen das, was geschah.
 * abschnitte: je Fahrt { art: "fahrt", linie, zug (Seite des Zugs oder ""), richtung, von, nach, ab, an, ausgefallen,
 * hieltNicht (der Halt, an dem man aussteigen wollte und den der Zug ausließ, sonst ""),
 * halte: [{ name, href, an, ab, gleis, gleisNeu, entfiel }] }, je Weg { art: "weg", text }, je Zug, der nicht kam,
 * { art: "ausfall", … }, dort, wo man ihn nehmen wollte.
 */
export function nachgefahren(r: Partial<Pick<Reise, "soll" | "realistisch" | "hinweise">> | null | undefined): { satz: Stufenstueck[]; abschnitte: Abschnitt[]; hinweise: string[] } {
  const soll = r?.soll, real = r?.realistisch ?? soll;
  const satz: Stufenstueck[] = [];
  if (soll?.erreicht) satz.push([`Laut Plan an ${hm(soll.ankunft)}. `]);
  if (!real?.erreicht) satz.push(["So kam es: Das Ziel wurde nicht erreicht.", "schlecht"]);
  else {
    const d = real.gegen_soll_min ?? minuten(real.ankunft, soll?.ankunft);
    satz.push([`So kam es: an ${hm(real.ankunft)}, `], d > 0 ? [`${mehr(d)} später`, d >= 15 ? "schlecht" : d > 5 ? "zaeh" : ""] : ["pünktlich", "gut"], ["."]);
  }
  // „ICE 45 hält nicht in Mainz, Hauptbahnhof, Ausstieg in Frankfurt (Main) Flughafen Fernbahnhof.“
  const ausgelassen = (real?.ereignisse ?? []).filter((e) => e.art === "halt_ausgelassen")
    .map((e) => ({ ausstieg: e.halt?.name, halt: / hält nicht in (.+), Ausstieg in /.exec(e.text)?.[1] ?? "" }));
  const gefahren = (real?.abschnitte ?? []).map((a): { ab: string; a: Abschnitt } => ({ ab: a.ab, a: abschnitt(a) }));
  const fehlend = (real?.ereignisse ?? []).filter((e) => e.art === "zug_kam_nicht").map((e) => ({ ab: e.zeit, a: ausfall(e.zeit, e.linie ?? "", e.halt?.name ?? "") }));
  // Der ausgefallene Zug steht vor dem, was man stattdessen nahm
  const abschnitte = [...fehlend, ...gefahren].sort((x, y) => Date.parse(x.ab) - Date.parse(y.ab)).map((x) => x.a);

  function ausfall(wann: string, linie: string, halt: string): Abschnitt {
    // Im Plan steht der Zug mit Nummer und Ziel; nach einer neuen Planung kennt die Seite nur seine Linie
    const p = (soll?.abschnitte ?? []).find((x) => x.art === "fahrt" && x.linie === linie && hm(x.soll_ab ?? x.ab) === hm(wann));
    return { art: "ausfall", zeit: hm(wann), linie: p ? zugDerReise(p) : zugTitel(linie), zug: p ? zugSeite(p) : "", von: p?.von?.name ?? halt, nach: p?.nach?.name ?? "",
      was: !p ? "kam nicht" : p.ausgefallen ? "fiel aus" : `hielt nicht in ${p.von?.name ?? halt}` };
  }

  function abschnitt(a: Reisestueck): Abschnitt {
    if (a.art !== "fahrt") {
      const gleich = a.von?.name && a.von?.name === a.nach?.name;
      return { art: "weg", text: gleich ? `Umstieg in ${a.von!.name}` : `${a.dauer_min} min zu Fuß${a.nach?.name ? ` zu ${a.nach.name}` : ""}` };
    }
    return {
      art: "fahrt", linie: zugDerReise(a), zug: zugSeite(a), richtung: a.richtung ?? "", betreiber: a.betreiber ?? "",
      von: a.von?.name ?? "", nach: a.nach?.name ?? "", ab: zeit(a.ab, a.soll_ab), an: zeit(a.an, a.soll_an), ausgefallen: !!a.ausgefallen,
      hieltNicht: ausgelassen.find((e) => e.ausstieg === a.nach?.name)?.halt ?? "", echtzeit: a.echtzeit !== false,
      halte: (a.halte ?? []).map((h) => ({
        name: h.name, href: pfad("ort", h.name), an: h.soll_an ? zeit(h.ist_an, h.soll_an) : null, ab: h.soll_ab ? zeit(h.ist_ab, h.soll_ab) : null,
        gleis: h.gleis_ist || h.gleis || "", gleisNeu: !!h.gleis_ist && h.gleis_ist !== h.gleis, entfiel: !!h.ausgelassen,
      })),
    };
  }
  return { satz, abschnitte, hinweise: r?.hinweise ?? [] };
}
