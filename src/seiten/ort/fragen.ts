// Was die Ortsseite beim Server fragt. lies(adresse, frage) ist hole oder holeEinmal aus lib/daten.ts.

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

/** stadt: der Ort ist eine Stadt oder Gemeinde. bekannt nur ohne Halte: ob es den Ort überhaupt gibt. */
interface Ortsantwort { tag: string; fenster: boolean; d: Erkundet; k: ReturnType<typeof kopf>; stadt: boolean; bahnhoefe: string[]; bekannt?: boolean }

/**
 * Der Ort an einem Tag: zuerst als Stadt oder Gemeinde (dorthin führt die Karte), sonst als Bahnhof (dorthin führt
 * die Suche). Eine Stadt bringt ihre Bahnhöfe mit (`bahnhoefe`). Ohne Halte fragt sie nach, ob es den Ort überhaupt
 * gibt (bekannt).
 */
export async function holeOrt(lies: Holen, ort: string, tag: string, fenster = false): Promise<Ortsantwort> {
  const s = await lies("/erkunden/abfrage", ortsfrage(ort, tag, "gemeinde", fenster));
  const ks = kopf(s, ort, tag, undefined, { fenster });
  if (!ks.leer) return { tag, fenster, d: s, k: ks, stadt: true, bahnhoefe: bahnhoefe(s) };
  const d = await lies("/erkunden/abfrage", ortsfrage(ort, tag, "bahnhof", fenster));
  const k = kopf(d, ort, tag, undefined, { fenster });
  if (!k.leer) return { tag, fenster, d, k, stadt: false, bahnhoefe: [ort] };
  const gestern = heute(-1);
  const gibt = (dimension: string) => lies("/editor/werte", { dimension, suche: ort, frage: { von: gestern, bis: gestern } })
    .then((w) => !!w?.werte?.some((x) => x.wert === ort), () => false);
  const [alsStadt, alsBahnhof] = await Promise.all([gibt("gemeinde"), gibt("bahnhof")]);
  return { tag, fenster, d, k, stadt: alsStadt, bahnhoefe: [], bekannt: alsStadt || alsBahnhof };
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
