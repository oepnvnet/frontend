// Aus der Antwort von GET /reise/zeiten die Abfahrten, wie die Seite sie zeigt.
// Der Server rechnet je Abfahrtszeit im Raster (alle 15 Minuten) und je Tag, welche Verbindung der Plan nimmt und wie
// lange die Reise in Wirklichkeit dauerte. Die Seite fasst das je Zug zusammen: welcher Zug zuerst fährt (zug_ab, linie),
// steht in jeder Fahrt. Fahrzeiten zählen ab der Abfahrt dieses Zuges, nicht ab der Abfahrtszeit im Raster.
// Nennt eine Fahrt ihre Abschnitte (abschnitte: [{ linie, von, nach, soll_ab, soll_an, ist_ab, ist_an, ausfall }],
// riss: der Halt, an dem der Plan riss), heißt die Zeile nach der Kette der Linien („RB79 → S4“) und kennt ihre
// Umstiege; riss der Plan an einem Umstieg, war an diesem Tag der Anschluss verpasst. Ohne Abschnitte bleibt es bei der
// ersten Linie.

import { zugTitel } from "../../lib/zuege.ts";
import type { Reisefahrt } from "../../lib/antworten.ts";

/** Höchstens so viele Minuten später am Ziel als geplant gilt als pünktlich, wie überall auf oepnv.net. */
export const TOLERANZ = 5;

// Dieselbe Linie bis zu so vielen Minuten früher oder später an einem anderen Tag gilt als derselbe Zug (der Plan verschiebt sich)
const NAEHE = 3;

const minuten = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));
/** Minuten seit Mitternacht als Uhrzeit „HH:MM“, über Mitternacht weiter. */
export const uhr = (m: number) => `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

function mitte(werte: number[]) {
  if (!werte.length) return null;
  const s = [...werte].sort((a, b) => a - b);
  const h = Math.floor(s.length / 2);
  return s.length % 2 ? s[h] : Math.round((s[h - 1] + s[h]) / 2);
}

// Der häufigste Wert, bei Gleichstand der kleinste
function haeufigster<T extends number | string>(werte: T[]) {
  const n = new Map<T, number>();
  for (const w of werte) n.set(w, (n.get(w) ?? 0) + 1);
  return [...n].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0][0];
}

/** Der Name einer Fahrt; ältere Server schicken nur Linie und Nummer. */
export const zugDerReise = (x: { zug?: string; linie?: string; nummer?: string }) => x.zug || zugTitel(x.linie, x.nummer);

/** Der Zug, an dessen Ausfall der Plan riss: er fiel aus oder hielt dort nicht, wo man ein- oder aussteigen wollte. Sonst "". */
function ausgefallenerZug(f: Reisefahrt) {
  if (!f.gerissen) return "";
  const a = (f.abschnitte ?? []).find((x, i, alle) => x.ausfall && [x.von, x.nach, alle[i - 1]?.nach].includes(f.riss ?? ""));
  return a ? zugDerReise(a) : "";
}

/** Eine Abfahrt an einem Tag. ausfall: der Zug, an dessen Ausfall der Plan scheiterte („ICE 1123“), sonst "". plan, ist und mehr (später als geplant) in Minuten; ist und mehr null, wenn sie nicht ankam. */
export interface Tagesfahrt { tag: string; ab: string; plan: number; ist: number | null; mehr: number | null; grund: string; riss: string; verpasst: boolean; ausfall: string; unbekannt: boolean }
interface Fahrttag extends Omit<Tagesfahrt, "ab"> { ab: number; name: string; warten: number; umstiege: string[]; umsteigen: number }
/** Ein Zug über alle Tage; was die Felder sagen, steht bei abfahrten(). */
export interface Abfahrt {
  schluessel: string; minute: number; ab: string; linie: string; name: string; umstiege: string[]; umsteigen: number; verpasst: number; ausfall: number; gerissen: number; n: number; puenktlich: number;
  anteil: number; plan: number; meist: number | null; laengste: number | null; nie: number; unbekannt: number; tage: Tagesfahrt[];
}

/**
 * Je Zug eine Zeile, nach Abfahrt sortiert: { schluessel, ab ("06:32"), minute (Abfahrt in Minuten seit Mitternacht),
 * linie, name (wie die Züge heißen: „RE5“, „ICE 229 → S11“; der häufigste), umstiege (Halte, an denen man umsteigt, aus den Abschnitten), umsteigen (wie oft, auch ohne Abschnitte), verpasst (Tage, an denen dort der Anschluss riss), ausfall (Tage, an denen ein Zug der Reise ausfiel oder an Ein- oder Ausstieg nicht hielt), gerissen (Tage, an denen der Plan irgendwo riss), n (Tage, an denen er laut Plan fuhr),
 * puenktlich (Tage höchstens TOLERANZ Minuten später), anteil (0 bis 1), plan, meist, laengste (Minuten ab Abfahrt;
 * meist und laengste null, wenn er nie ankam), nie (Tage ohne Ankunft), unbekannt (Tage, an denen ein Fahrzeug der
 * Reise ohne Echtzeit fuhr: ob er pünktlich war, weiß niemand; sie zählen weder für n noch für nie), tage (je Tag
 * { tag, ab, plan, ist, mehr, grund, riss, verpasst, ausfall, unbekannt }) }. Ein Zug, dessen Tage alle unbekannt sind, fehlt.
 */
export function abfahrten(antwort: { abfahrten?: { ab: string; fahrten: Reisefahrt[] }[] } | null | undefined): Abfahrt[] {
  const gruppen: { linie: string; erstes: number; tage: Map<string, Fahrttag> }[] = [];
  for (const a of antwort?.abfahrten ?? []) {
    const raster = minuten(a.ab);
    for (const f of a.fahrten ?? []) {
      if (f.soll_min == null || !f.zug_ab) continue; // keine Verbindung im Plan
      let ab = minuten(f.zug_ab);
      if (ab < raster - 60) ab += 24 * 60; // nach Mitternacht
      const kette = (f.abschnitte ?? []).map((a) => a.linie).filter(Boolean);
      const linie = kette.length > 1 ? kette.join(" → ") : f.linie ?? "";
      let g = gruppen.find((x) => x.linie === linie && Math.abs(x.erstes - ab) <= NAEHE);
      if (!g) gruppen.push((g = { linie, erstes: ab, tage: new Map() }));
      // Führen zwei Abfahrtszeiten an einem Tag zum selben Zug, zählt die mit der kürzesten Wartezeit
      const alt = g.tage.get(f.tag);
      if (alt && alt.warten <= ab - raster) continue;
      const plan = raster + f.soll_min - ab;
      const ist = f.ist_min == null ? null : raster + f.ist_min - ab;
      const riss = f.gerissen ? f.riss ?? "" : "";
      // Ein Umstieg ist das Ende jedes Abschnitts außer dem letzten
      const umstiege = (f.abschnitte ?? []).slice(0, -1).map((a) => a.nach);
      const teile = f.abschnitte?.filter((x) => x.linie) ?? [];
      const name = (teile.length > 1 ? teile : [{ linie: f.linie ?? "", zug: f.zug ?? teile[0]?.zug, nummer: f.nummer ?? teile[0]?.nummer }]).map((x) => zugDerReise(x)).join(" → ");
      const ausfall = ausgefallenerZug(f);
      g.tage.set(f.tag, { tag: f.tag, name, ab, warten: ab - raster, plan, ist, mehr: ist == null ? null : ist - plan, unbekannt: !!f.ohne_echtzeit,
        grund: f.gerissen ? f.grund ?? "" : "", umstiege, umsteigen: f.umstiege ?? umstiege.length, riss, ausfall, verpasst: !ausfall && !!riss && umstiege.includes(riss) });
    }
  }
  return gruppen.map(({ linie, tage: m }) => {
    const tage = [...m.values()].sort((a, b) => a.tag.localeCompare(b.tag));
    const bekannt = tage.filter((t) => !t.unbekannt);
    const ist = bekannt.map((t) => t.ist).filter((i) => i != null);
    const ab = haeufigster(tage.map((t) => t.ab));
    const puenktlich = bekannt.filter((t) => t.mehr != null && t.mehr <= TOLERANZ).length;
    const umstiege = tage.find((t) => t.umstiege.length)?.umstiege ?? [];
    return {
      schluessel: `${uhr(ab)} ${linie}`,
      minute: ab,
      ab: uhr(ab),
      linie,
      name: haeufigster(tage.map((t) => t.name)),
      umstiege,
      umsteigen: Math.max(0, ...tage.map((t) => t.umsteigen)),
      verpasst: bekannt.filter((t) => t.verpasst).length,
      ausfall: bekannt.filter((t) => t.ausfall).length,
      gerissen: bekannt.filter((t) => t.riss).length,
      n: bekannt.length,
      puenktlich,
      anteil: bekannt.length ? puenktlich / bekannt.length : 0,
      plan: mitte(tage.map((t) => t.plan))!,
      meist: mitte(ist),
      laengste: ist.length ? Math.max(...ist) : null,
      nie: bekannt.length - ist.length,
      unbekannt: tage.length - bekannt.length,
      tage: tage.map(({ tag, ab: abMin, plan, ist: i, mehr, grund, riss, verpasst, ausfall, unbekannt }) => ({ tag, ab: uhr(abMin), plan, ist: i, mehr, grund, riss, verpasst, ausfall, unbekannt })),
    };
  }).filter((z) => z.n > 0).sort((a, b) => a.minute - b.minute || a.linie.localeCompare(b.linie));
}

/** Ein Tag kurz: „Mo 14.12.“ */
export function tagKurz(t: string) {
  const d = new Date(t + "T12:00:00Z");
  return `${d.toLocaleDateString("de-DE", { weekday: "short", timeZone: "UTC" }).replace(".", "")} ${d.getUTCDate()}.${d.getUTCMonth() + 1}.`;
}

