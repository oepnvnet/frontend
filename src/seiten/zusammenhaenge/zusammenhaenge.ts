// Was die Seite Zusammenhänge sagt, aus GET /muster/zusammenhaenge. Der Server schickt nur Aussagen, die er geprüft hat; hier
// bekommen sie Worte und ihre Zeichnung. Ein Thema ohne Aussage fehlt, ein neues reiht sich ein.
//
// Die Sätze sagen, was gezählt wurde, nicht warum: „Bei Regen sind …“, nie „wegen“.

import { vonHundert } from "@oepnvnet/style";
import { zahl } from "../../lib/zeit.ts";
import type { Option, Vergleichsring, Vergleichssaeule, Vergleichsworte } from "@oepnvnet/style";
import type { Aussage, Vergleichsfrage, Vergleichsteil, Zusammenhaenge } from "../../lib/antworten.ts";
import type { Frage } from "../../lib/weg.svelte.ts";

type Art = Aussage["art"];

const ARTEN: Record<Art, { wahl: string; von: string }> = {
  bus: { wahl: "Bus", von: "Bussen" },
  stadtbahn: { wahl: "Tram & U", von: "Trams und U-Bahnen" },
  sbahn: { wahl: "S-Bahn", von: "S-Bahnen" },
  zug: { wahl: "Zug", von: "Zügen" },
};
const ALLE: Art[] = ["bus", "stadtbahn", "sbahn", "zug"];

interface Thema {
  frage: Vergleichsfrage;
  /** Anfang des Satzes: „Bei Regen sind 21 von 100 Zügen zu spät“ */
  wann: string;
  /** Zusatz hinter dem Verkehrsmittel */
  wo?: string;
  /** Der Rest der Überschrift, wenn keine hundert Punkte danebenstehen oder es seltener zu spät ist: „im Trockenen 17“ */
  sonst: string;
  worte: Vergleichsworte;
  /** Welches Verkehrsmittel zuerst zu sehen ist */
  zuerst?: Art;
  /** Womit der Absatz unter „So wurde gerechnet“ beginnt */
  name: string;
}

// Die Reihenfolge der Seite: Das erste Thema mit einer Aussage eröffnet sie
const THEMEN: Thema[] = [
  { frage: "spiel", wann: "Rund ums Heimspiel", wo: "am Stadion", sonst: "ohne Spiel", name: "Heimspiele der 1. bis 3. Liga und im DFB-Pokal: Haltestellen bis 3 km um das Stadion, von zwei Stunden vor bis vier Stunden nach dem Anpfiff",
    worte: { sonst: "auch ohne Spiel", mehr: "mehr am Spieltag", weniger: "weniger am Spieltag" } },
  { frage: "regen", wann: "Bei Regen", sonst: "im Trockenen", zuerst: "zug", name: "Regen: Stunden mit mindestens 1 mm an der nächsten Wetterstation. Sehr stark heißt ab 4 mm in der Stunde",
    worte: { sonst: "auch im Trockenen", mehr: "mehr bei Regen", weniger: "weniger bei Regen" } },
  { frage: "ferien", wann: "In den Schulferien", sonst: "an Schultagen", name: "Schulferien: Montag bis Freitag, ohne die Tage um Weihnachten",
    worte: { sonst: "auch in den Ferien", mehr: "mehr in den Ferien", weniger: "weniger in den Ferien" } },
  { frage: "schnee", wann: "Wenn Schnee liegt,", sonst: "ohne Schnee", name: "Schnee: mindestens 1 cm am Morgen",
    worte: { sonst: "auch ohne Schnee", mehr: "mehr bei Schnee", weniger: "weniger bei Schnee" } },
  { frage: "frost", wann: "Bei Frost", sonst: "bei mildem Wetter", name: "Frost: Stunden unter 0 Grad",
    worte: { sonst: "auch bei mildem Wetter", mehr: "mehr bei Frost", weniger: "weniger bei Frost" } },
  { frage: "sturm", wann: "Bei Sturm", sonst: "bei wenig Wind", name: "Sturm: Böen ab Windstärke 8",
    worte: { sonst: "auch bei wenig Wind", mehr: "mehr bei Sturm", weniger: "weniger bei Sturm" } },
  { frage: "feiertag", wann: "An Feiertagen", sonst: "an Werktagen", name: "Feiertage von Montag bis Freitag",
    worte: { sonst: "auch an Feiertagen", mehr: "mehr an Feiertagen", weniger: "weniger an Feiertagen" } },
];

/** Eine Folge als Säulen. titel: die Überschrift, wenn das Thema schon eine andere Zeichnung hat. */
export interface Saeulenbild { titel: string; name: string; werte: Vergleichssaeule[] }
export interface Ringbild { titel: string; name: string; einheit: string; werte: Vergleichsring[] }

export interface Abschnitt {
  frage: Vergleichsfrage; satz: string; mit: number; ohne: number; worte: Vergleichsworte;
  /** wahl: Name der Auswahl des Verkehrsmittels, damit Vorleser die Themen unterscheiden */
  art: Art; arten: Option<Art>[]; wahl: string; saeulen: Saeulenbild | null; ringe: Ringbild | null;
}

const stundeWort = (h: number) => (h === 0 ? "in der Stunde des Anpfiffs" : `${Math.abs(h) === 1 ? "eine Stunde" : `${["zwei", "drei", "vier", "fünf"][Math.abs(h) - 2] ?? zahl(Math.abs(h))} Stunden`} ${h < 0 ? "vor" : "nach"} dem Anpfiff`);
const STAERKEN = ["ein paar Tropfen", "leicht", "mittel", "stark", "sehr stark"];
const gross = (s: string) => s[0].toUpperCase() + s.slice(1);

/** Steigt (oder fällt, mit -1) die Folge durchweg? Ein halber Punkt zurück zählt nicht als Umkehr. */
const durchweg = (werte: number[], richtung: 1 | -1) =>
  richtung * (werte.at(-1)! - werte[0]) >= 2 && werte.every((w, i) => i === 0 || richtung * (w - werte[i - 1]) > -0.5);

function saeulenbild(a: Aussage): Saeulenbild | null {
  const { stunde, staerke, tageszeit } = a.teile ?? {};
  if (genug(stunde)) {
    const spaeteste = stunde.reduce((m, t) => (t.mit > m.mit ? t : m));
    return {
      titel: `Am häufigsten zu spät: ${stundeWort(spaeteste.wert)}`, name: "Zu spät je Stunde vor und nach dem Anpfiff",
      werte: stunde.map((t) => {
        const kurz = `${t.wert < 0 ? "−" : t.wert > 0 ? "+" : ""}${Math.abs(t.wert)}`;
        // Ein Spiel dauert mit Pause knapp zwei Stunden
        return { mit: t.mit, ohne: t.ohne, name: t.wert ? `${kurz} Std.` : "", kurz: t.wert ? kurz : " ", voll: gross(stundeWort(t.wert)), marke: t.wert === 0 ? "Anpfiff" : t.wert === 2 ? "Abpfiff" : undefined };
      }),
    };
  }
  if (genug(staerke)) {
    return {
      titel: durchweg(staerke.map((t) => t.mit), 1) ? "Je stärker der Regen, desto häufiger zu spät" : "Von ein paar Tropfen bis sehr stark", name: "Zu spät nach Stärke des Regens",
      werte: staerke.map((t) => ({ mit: t.mit, ohne: t.ohne, name: STAERKEN[t.wert - 1] ?? t.name ?? "", kurz: t.wert === 1 ? "Tropfen" : undefined, voll: `${gross(STAERKEN[t.wert - 1] ?? "")}, ${t.name} in der Stunde` })),
    };
  }
  if (genug(tageszeit)) {
    return {
      titel: "Nach Tageszeit", name: "Zu spät nach Tageszeit",
      werte: tageszeit.map((t) => ({ mit: t.mit, ohne: t.ohne, name: `${t.wert} bis ${t.wert + 3} Uhr`, kurz: `${t.wert} Uhr` })),
    };
  }
  return null;
}

function ringbild(a: Aussage): Ringbild | null {
  const w = a.teile?.entfernung;
  if (!genug(w)) return null;
  return {
    titel: durchweg(w.map((t) => t.mit), -1) ? "Je näher am Stadion, desto häufiger zu spät" : "Nach Entfernung zum Stadion",
    name: `Zu spät von 100 ${ARTEN[a.art].von}, nach Entfernung zum Stadion`, einheit: `Zu spät von 100 ${ARTEN[a.art].von}`,
    werte: w.map((t) => ({ mit: t.mit, ohne: t.ohne, name: `${t.wert} bis ${t.wert + 1} km`, marke: `${t.wert + 1} km` })),
  };
}

// Aus weniger als drei Schritten wird keine Folge
const genug = (t: Vergleichsteil[] | undefined): t is Vergleichsteil[] => (t?.length ?? 0) >= 3;

/**
 * Die Themen der Seite in ihrer Reihenfolge. frage: was in der Adresse steht, je Thema das Verkehrsmittel (`regen=bus`).
 * Der Satz lässt weg, was die hundert Punkte daneben sagen. Sonst nennt er beide Zahlen, auch wenn es seltener zu spät ist: Das
 * überrascht, und aus den Punkten liest man es schlecht.
 */
export function abschnitte(antwort: Zusammenhaenge | null, frage: Frage = {}): Abschnitt[] {
  const themen = THEMEN.map((t) => ({ t, aussagen: ALLE.flatMap((art) => antwort?.aussagen.find((a) => a.frage === t.frage && a.art === art) ?? []) })).filter((x) => x.aussagen.length);
  return themen.map(({ t, aussagen }, i) => {
    const a = aussagen.find((x) => x.art === frage[t.frage]) ?? aussagen.find((x) => x.art === t.zuerst) ?? aussagen[0];
    const v = vonHundert(a), saeulen = saeulenbild(a), ringe = ringbild(a);
    // Hundert Punkte zeigt das erste Thema und jedes ohne eigene Folge
    const mitPunkten = i === 0 || (!saeulen && !ringe);
    const kern = `${t.wann} sind ${v.mit} von 100 ${ARTEN[a.art].von}${t.wo ? ` ${t.wo}` : ""} zu spät`;
    return {
      frage: t.frage, satz: mitPunkten && v.mit >= v.sonst ? `${kern}.` : `${kern}, ${t.sonst} ${v.sonst}.`, mit: a.mit, ohne: a.ohne, worte: t.worte,
      art: a.art, arten: aussagen.map((x) => ({ wert: x.art, name: ARTEN[x.art].wahl })),
      wahl: `Verkehrsmittel ${t.wann[0].toLowerCase()}${t.wann.slice(1).replace(",", "")}`, saeulen, ringe,
    };
  });
}

const TAG = new Intl.DateTimeFormat("de-DE", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const tagWort = (t: string) => TAG.format(new Date(`${t}T00:00:00Z`));
const komma = (x: number) => zahl(x, 1);

export interface Rechnung {
  zeitraum: string; toleranz: number;
  themen: { name: string; grundlage: string; zeilen: string[] }[];
  quellen: { name: string; lizenz: string; href?: string }[];
}

/** Was unter „So wurde gerechnet“ steht, und die Quellen, die die Seite nennen muss. */
export function rechnung(antwort: Zusammenhaenge): Rechnung {
  const quellen = new Map<string, Rechnung["quellen"][number]>();
  for (const q of antwort.aussagen.flatMap((a) => a.quellen)) {
    // Die Lizenz nur, wenn sie eine ist und nicht schon im Namen steht („OpenLigaDB (ODbL)“)
    const lizenz = /^(CC|dl-de|ODbL)/.test(q.lizenz) && !q.name.includes(q.lizenz.split(" ")[0]) ? q.lizenz : "";
    quellen.set(q.name, { name: q.name, lizenz, href: q.bedingungen });
  }
  return {
    zeitraum: `${tagWort(antwort.von)} bis ${tagWort(antwort.bis)}`, toleranz: antwort.toleranz_min, quellen: [...quellen.values()],
    themen: THEMEN.flatMap((t) => {
      const a = ALLE.flatMap((art) => antwort.aussagen.find((x) => x.frage === t.frage && x.art === art) ?? []);
      return a.length ? [{ name: t.name, grundlage: a[0].grundlage, zeilen: a.map((x) =>
        `${ARTEN[x.art].wahl}: ${komma(x.mit)} statt ${komma(x.ohne)} von 100, an ${x.tage} Tagen gegen ${x.vergleichstage}. Der Unterschied liegt mit 95 % Sicherheit zwischen ${komma(x.von)} und ${komma(x.bis)}.`) }] : [];
    }),
  };
}
