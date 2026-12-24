// Was die Ortsseite beim Server fragt. lies(adresse, frage) ist hole oder holeEinmal aus lib/daten.ts.

import { mitUmlauten } from "../../lib/ortssuche.ts";
import { tag as heute } from "../../lib/zeit.ts";
import { anschlussSatz, anschlussText, punkte } from "./anschluss.ts";
import { bahnhoefe, kopf, ortsfrage, tagMitten } from "./kopf.ts";
import { bahnsteige, stundenDesTags, zugangSatz } from "./zugang.ts";
import type { Erkundet } from "../../lib/antworten.ts";
import type { Holen } from "../../lib/daten.ts";
import type { Serverfehler } from "../../lib/typen.ts";

// Eine Antwort 400 heißt hier: für diesen Ort gibt es das nicht (keine Zugankünfte, kein Bahnhof der DB). Dann fehlt der Teil.
const ohneEingabefehler = (e: Serverfehler | null | undefined) => {
  if (e?.status === 400) return null;
  throw e;
};

/** stadt: der Ort ist eine Stadt oder Gemeinde. Nur ohne Zeiten: bekannt, ob es den Ort überhaupt gibt, sonst aehnlich, was so ähnlich heißt. */
interface Ortsantwort { tag: string; fenster: boolean; d: Erkundet; k: ReturnType<typeof kopf>; stadt: boolean; bahnhoefe: string[]; bekannt?: boolean; aehnlich?: string[] }

/**
 * Der Ort an einem Tag: zuerst als Stadt oder Gemeinde (dorthin führt die Karte), sonst als Bahnhof (dorthin führt
 * die Suche). Eine Stadt bringt ihre Bahnhöfe mit (`bahnhoefe`). Ohne gemeldete Zeiten fragt sie nach, ob es den Ort
 * überhaupt gibt (bekannt); die Tafel zeigt ihn dann trotzdem, sie folgt dem Fahrplan.
 */
export async function holeOrt(lies: Holen, ort: string, tag: string, fenster = false): Promise<Ortsantwort> {
  const s = await lies("/erkunden/abfrage", ortsfrage(ort, tag, "gemeinde", fenster));
  const ks = kopf(s, ort, tag, undefined, { fenster });
  if (!ks.leer) return { tag, fenster, d: s, k: ks, stadt: true, bahnhoefe: bahnhoefe(s) };
  const d = await lies("/erkunden/abfrage", ortsfrage(ort, tag, "bahnhof", fenster));
  const k = kopf(d, ort, tag, undefined, { fenster });
  if (!k.leer) return { tag, fenster, d, k, stadt: false, bahnhoefe: [ort] };
  const [staedte, halte] = await Promise.all([namen(lies, "gemeinde", ort), namen(lies, "bahnhof", ort)]);
  const alsStadt = staedte.includes(ort), alsBahnhof = halte.includes(ort);
  if (alsStadt || alsBahnhof) return { tag, fenster, d: alsStadt ? s : d, k, stadt: alsStadt, bahnhoefe: alsStadt ? bahnhoefe(s) : [ort], bekannt: true };
  return { tag, fenster, d, k, stadt: false, bahnhoefe: [], bekannt: false, aehnlich: await aehnliche(lies, ort, [...staedte, ...halte]) };
}

/** Die Namen, die der Server zu einem Text findet, die besten zuerst. */
async function namen(lies: Holen, dimension: "gemeinde" | "bahnhof", suche: string): Promise<string[]> {
  if (suche.length < 2) return [];
  return lies("/editor/werte", { dimension, suche, frage: { von: heute(-1), bis: heute(-1) } }).then((w) => (w?.werte ?? []).map((x) => x.wert), () => []);
}

/** So viele ähnliche Orte schlägt die Seite vor, wenn es den Ort nicht gibt. */
export const AEHNLICHE = 6;

/**
 * Orte, die so ähnlich heißen: „Titisee“ → „Titisee-Neustadt“, „Koeln“ → „Köln“, „Mühldorf (Oberbay)“ → „Mühldorf a.Inn“.
 * Der Server kennt dafür /orte/aehnlich; ein älterer nicht, dann sucht die Seite selbst: gefunden ist, was er zum ganzen Namen
 * schon nannte, sonst fragt sie mit Umlauten und mit dem ersten Wort.
 */
async function aehnliche(lies: Holen, ort: string, gefunden: string[]) {
  const vomServer = await lies(`/orte/aehnlich?${new URLSearchParams({ name: ort })}`).then((d) => d?.orte?.map((o) => o.name) ?? [], () => []);
  if (vomServer.length) return [...new Set(vomServer)].slice(0, AEHNLICHE);
  const versuche = [mitUmlauten(ort), ort.split(/[\s(,/]/)[0], mitUmlauten(ort.split(/[\s(,/]/)[0])];
  for (const v of new Set(versuche.filter((v) => v !== ort))) {
    if (gefunden.length) break;
    gefunden = (await Promise.all([namen(lies, "gemeinde", v), namen(lies, "bahnhof", v)])).flat();
  }
  return [...new Set(gefunden)].slice(0, AEHNLICHE);
}

/** Aufzüge, Rolltreppen und Bahnsteige: { tag, satz, zeilen, hinweis }. */
export async function holeZugang(lies: Holen, ort: string, tag: string) {
  const frage = { von: tag, bis: tag, bahnhof: ort };
  const [anlagen, steige] = await Promise.all([
    lies("/muster/anlagen", frage).catch(ohneEingabefehler),
    lies("/muster/bahnsteige", frage).catch(ohneEingabefehler),
  ]);
  const stunden = stundenDesTags(tag, anlagen?.bis, tag === heute(0));
  const zeilen = bahnsteige(anlagen, steige, stunden);
  const satz = zugangSatz(anlagen, zeilen, tagMitten(tag), stunden);
  return { tag, satz, zeilen: satz ? zeilen : [], hinweis: anlagen && !anlagen.gefunden ? anlagen.hinweis : "" };
}

/** Anschlüsse und Puffer: { tag, satz, text, punkte, von, bis, hinweis }. */
export async function holeAnschluesse(lies: Holen, ort: string, tag: string) {
  const [d, puffer] = await Promise.all([
    lies(`/karte/anschluesse?${new URLSearchParams({ bahnhof: ort, von: tag, bis: tag })}`).catch(ohneEingabefehler),
    lies("/muster/puffer", { von: tag, bis: tag, bahnhof: ort }).catch(ohneEingabefehler),
  ]);
  const satz = d ? anschlussSatz(d, tagMitten(tag)) : null;
  if (!d || !satz) return { tag, satz: null, hinweis: d?.hinweise?.[0] ?? "" };
  return { tag, satz, text: anschlussText(d, puffer), punkte: punkte(d), von: d.umstieg_min, bis: d.fenster_min, hinweis: "" };
}
