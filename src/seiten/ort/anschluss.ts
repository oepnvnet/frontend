// Anschlüsse an einem Tag aus GET /karte/anschluesse: jedes Paar aus ankommendem und abfahrendem Zug mit 4 bis 30
// Minuten laut Plan (auskunft.anschluss_*) gilt als Umstieg. Er hielt, wenn nach den echten Zeiten noch genug Zeit blieb.
// Ein Paar zählt die Umstiege mit Echtzeit beider Züge (geplant) und die, bei denen ein Zug ausfiel (ausfall).
// Dazu POST /muster/puffer: wie spät die Züge hier höchstens ankamen.

import { stufeVonZehn } from "@oepnvnet/style";
import { pfad } from "../../lib/weg.svelte.ts";
import { linieGenannt } from "../../lib/zuege.ts";
import { vonZehn, zahl, zehntel } from "../../lib/zeit.ts";
import type { Stufe } from "@oepnvnet/style";
import type { Anschluesse, Anschluss, Puffer } from "../../lib/antworten.ts";
import type { Kopfsatz, Stueck } from "../../lib/typen.ts";

/** Paare mit weniger Umstiegen sagen wenig und fehlen im Bild. */
export const MINDESTENS = 3;

const anteil = (gehalten: number, n: number) => (n ? (gehalten / n) * 100 : null);

type Zaehlung = Partial<Pick<Anschluesse, "geplant" | "gehalten" | "ohne_daten">>;

/** Wie viele der gezählten Umstiege hielten, in Prozent; null ohne Umstiege mit Echtzeit. */
export function gesamt(d: Zaehlung | null | undefined) {
  const n = (d?.geplant ?? 0) - (d?.ohne_daten ?? 0);
  return { n, anteil: anteil(d?.gehalten ?? 0, n) };
}

/** „S6 → S11“ als kurzer Name, im Titel mit Herkunft und Ziel. */
const kurz = (p: Anschluss) => `${linieGenannt(p.von)} → ${linieGenannt(p.nach)}`;

/** Ein Linienpaar im Bild. minuten: Zeit laut Plan, wert: wie viele von zehn Umstiegen hielten, n: gezählte Umstiege. */
export interface Anschlusspunkt { name: string; titel: string; minuten: number; wert: number; n: number; stufe: Stufe; href: string }

/**
 * Die Punkte des Bilds: die häufigsten und die unsichersten Paare, jedes einmal, mit mindestens MINDESTENS Umstiegen.
 * x: Minuten zum Umsteigen laut Plan, y: wie viele von zehn hielten (genau, nicht gerundet). href: die Reise von der
 * Herkunft des ankommenden Zugs zum Ziel des abfahrenden, über diesen Umstieg.
 */
export function punkte(d: { haeufig?: Anschluss[] | null; wacklig?: Anschluss[] | null } | null | undefined): Anschlusspunkt[] {
  const gesehen = new Map<string, Anschluss>();
  for (const p of [...(d?.haeufig ?? []), ...(d?.wacklig ?? [])]) {
    const k = `${p.von}|${p.herkunft}|${p.nach}|${p.ziel}`;
    if (!gesehen.has(k)) gesehen.set(k, p);
  }
  return [...gesehen.values()]
    .map((p) => {
      const n = p.geplant + p.ausfall;
      const a = anteil(p.gehalten, n);
      return {
        name: kurz(p),
        titel: `${linieGenannt(p.von)} aus ${p.herkunft} → ${linieGenannt(p.nach)} nach ${p.ziel}: ${zahl(p.gehalten)} von ${zahl(n)} Umstiegen klappten, ${zahl(p.puffer_min)} Minuten Zeit laut Plan`,
        minuten: p.puffer_min,
        wert: a! / 10,
        n,
        stufe: stufeVonZehn(vonZehn(a!)),
        href: pfad("verbindung", { von: p.herkunft, nach: p.ziel }),
      };
    })
    .filter((p) => p.n >= MINDESTENS)
    .sort((a, b) => b.n - a.n);
}

/**
 * Welche Punkte einen Namen tragen: der unsicherste und die häufigsten, solange sich die Namen nicht überdecken.
 * x(m), y(w): Lage in Pixeln. breite: Platz rechts bis zum Rand. Liefert je Punkt { ...punkt, cx, cy, name: bool, links }.
 */
export function beschrifte<P extends Pick<Anschlusspunkt, "name" | "minuten" | "wert" | "n">>(liste: P[], x: (minuten: number) => number, y: (wert: number) => number, breite: number, { zeichen = 7, hoehe = 16, hoechstens = 5 } = {}) {
  const lage = liste.map((p) => ({ ...p, cx: x(p.minuten), cy: y(p.wert), beschriftet: false, links: false }));
  const reihe = [...lage].sort((a, b) => a.wert - b.wert || b.n - a.n);
  const zuerst = [reihe[0], ...lage].filter(Boolean);
  const belegt: { l: number; r: number; o: number; u: number; punkt?: P }[] = [];
  // Punkte selbst sind belegt, damit kein Name über einem anderen Punkt steht
  for (const p of lage) belegt.push({ l: p.cx - 9, r: p.cx + 9, o: p.cy - 9, u: p.cy + 9, punkt: p });
  let zahlNamen = 0;
  for (const p of zuerst) {
    if (p.beschriftet || zahlNamen >= hoechstens) continue;
    const w = p.name.length * zeichen;
    const links = p.cx + 14 + w > breite;
    const seiten = links ? { l: p.cx - 14 - w, r: p.cx - 14 } : { l: p.cx + 14, r: p.cx + 14 + w };
    const box = { ...seiten, o: p.cy - hoehe / 2, u: p.cy + hoehe / 2 };
    if (box.l < 0) continue;
    const frei = belegt.every((b) => b.punkt === p || b.r < box.l || b.l > box.r || b.u < box.o || b.o > box.u);
    if (!frei) continue;
    belegt.push(box);
    p.beschriftet = true;
    p.links = links;
    zahlNamen++;
  }
  return lage;
}

/** Die Überschrift: wie viele von zehn Umstiegen klappten. null, wenn es keine gab. */
export function anschlussSatz(d: Zaehlung | null | undefined, tagWort: string): Kopfsatz | null {
  const { n, anteil: a } = gesamt(d);
  if (!n || a == null) return null;
  const Tag = tagWort.charAt(0).toUpperCase() + tagWort.slice(1);
  return { vorne: `${Tag} klappten `, zahl: zehntel(a, { nominativ: true }), hinten: " Umstiege zwischen Zügen.", stufe: stufeVonZehn(vonZehn(a)) };
}

/**
 * Der Satz darunter, in Stücken [Text, fett]: welcher Umstieg am seltensten klappte und wie spät die Züge hier höchstens
 * kamen. Das Zweite gilt für den ganzen Bahnhof; als Rat stünde es im Widerspruch zu dem einen Umstieg davor. puffer: Antwort von /muster/puffer oder null.
 */
export function anschlussText(d: Zaehlung & Partial<Pick<Anschluesse, "wacklig">>, puffer: Puffer | null | undefined) {
  const teile: Stueck[] = [];
  const w = (d.wacklig ?? []).find((p) => p.geplant + p.ausfall >= MINDESTENS);
  if (w) {
    const m = w.geplant + w.ausfall;
    teile.push(["Am seltensten klappte "], [kurz(w), true], [` aus ${w.herkunft}: ${zahl(w.gehalten)} von ${zahl(m)} Mal.`]);
  }
  if (puffer?.faelle) {
    const wie = zehntel(puffer.prozent, { nominativ: true });
    teile.push([`${teile.length ? " " : ""}${wie.charAt(0).toUpperCase()}${wie.slice(1)} Züge${wie.endsWith("10") ? "n" : ""} kamen hier höchstens `], [`${zahl(puffer.puffer)} Minuten`, true], [" zu spät an."]);
  }
  return teile;
}
