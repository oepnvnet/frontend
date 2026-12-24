// Wie man an einem Tag zu den Gleisen kam: Aufzüge und Rolltreppen aus POST /muster/anlagen, ihre Bahnsteige aus
// POST /muster/bahnsteige. Eine Anlage gehört zu den Gleisen, die ihre Beschreibung nennt („zu Gleis 8/9“,
// „BSTG. 3 - GL.4/5“, „Bstg.2 Gleis 3-4“). Was keine Gleise nennt, steht unter „weitere“.

import { zahl } from "../../lib/zeit.ts";
import type { Stufe } from "@oepnvnet/style";
import type { Anlage, Anlagen, Anlagentyp, Bahnsteige } from "../../lib/antworten.ts";

const TYPEN: Anlagentyp[] = ["Aufzug", "Rolltreppe"];
const MAL: Partial<Record<number, string>> = { 2: "zweimal", 3: "dreimal" };

/** Die Gleise, die eine Beschreibung nennt: „von Gleis 11/12 zu Gleis 1“ → ["11", "12", "1"]. */
export function gleiseAus(beschreibung: string | null | undefined) {
  const aus: string[] = [];
  for (const m of String(beschreibung ?? "").matchAll(/\b(?:gleise?|gl)\b\.?\s*(\d+[a-z]?(?:\s*[/-]\s*\d+[a-z]?)*)/gi)) {
    for (const g of m[1].split(/[/-]/)) aus.push(g.trim().toLowerCase());
  }
  return [...new Set(aus)];
}

const nachNummer = (a: string, b: string) => parseInt(a, 10) - parseInt(b, 10) || a.localeCompare(b);

/** Dauer in Worten: 0,4 → „25 Minuten“, 1 → „eine Stunde“, 5,2 → „5 Stunden“. */
export function dauer(stunden: number) {
  if (stunden < 1) return `${Math.max(1, Math.round(stunden * 60))} Minuten`;
  const h = Math.round(stunden);
  return h === 1 ? "eine Stunde" : `${zahl(h)} Stunden`;
}

/** zahl: Anlagen des Typs, still: davon mit Ausfall, ganz: alle standen den ganzen Tag. */
export interface Zustand { stufe: Stufe | "unbekannt"; zahl: number; still: number; ganz: boolean; text: string }
/** Ein Bahnsteig im Bild. */
export interface Bahnsteigzeile { name: string; gleise: string[]; aufzug: Zustand | null; rolltreppe: Zustand | null; text: string; stufe: Stufe }

/**
 * Der Zustand der Anlagen eines Typs an einem Bahnsteig. stufe: gut (alle liefen), zaeh (zeitweise still),
 * schlecht (alle standen den ganzen Tag), unbekannt (keine Meldung). text: was ausfiel, leer wenn alles lief.
 */
function zustand(anlagen: Anlage[], typ: Anlagentyp, tagStunden: number): Zustand | null {
  if (!anlagen.length) return null;
  const ganz = (a: Anlage) => a.ausfall_stunden >= tagStunden - 0.5;
  const still = anlagen.filter((a) => a.ausfall_stunden > 0 || a.zuletzt === "aus");
  const bekannt = anlagen.filter((a) => a.zuletzt !== "unbekannt" || a.ausfall_stunden > 0);
  if (!bekannt.length) return { stufe: "unbekannt", zahl: anlagen.length, still: 0, ganz: false, text: "" };
  if (!still.length) return { stufe: "gut", zahl: anlagen.length, still: 0, ganz: false, text: "" };
  const alleGanz = still.length === anlagen.length && still.every(ganz);
  const ganze = still.filter(ganz).length;
  let text: string;
  if (anlagen.length === 1) {
    const a = still[0];
    text = ganze ? `${typ} den ganzen Tag außer Betrieb`
      : a.ausfaelle >= 2 ? `${typ} ${MAL[a.ausfaelle] ?? `${a.ausfaelle}-mal`} ausgefallen, zusammen ${dauer(a.ausfall_stunden)}`
        : a.ausfall_stunden > 0 ? `${typ} ${dauer(a.ausfall_stunden)} außer Betrieb` : `${typ} zuletzt außer Betrieb`;
  } else {
    const wer = `${still.length} von ${anlagen.length} ${typ === "Aufzug" ? "Aufzügen" : "Rolltreppen"}`;
    text = ganze === still.length ? `${wer} den ganzen Tag außer Betrieb`
      : ganze ? `${wer} außer Betrieb, ${ganze} davon den ganzen Tag` : `${wer} zeitweise außer Betrieb`;
  }
  return { stufe: alleGanz ? "schlecht" : "zaeh", zahl: anlagen.length, still: still.length, ganz: alleGanz, text };
}

/** Die Anlagen eines Bahnsteigs; stufen: laut DB nur über Stufen erreichbar. */
interface Gruppe { gleise: string[]; stufen: boolean; anlagen: Anlage[] }

/**
 * Die Zeilen des Bilds: je Bahnsteig mit Anlagen eine Zeile { name, aufzug, rolltreppe, text, stufe }.
 * Bahnsteige ohne Anlagen fehlen, außer sie sind laut DB nur über Stufen erreichbar.
 * tagStunden: wie viele Stunden der Tag hatte, heute bis jetzt.
 */
export function bahnsteige(anlagen: Pick<Anlagen, "anlagen"> | null | undefined, steige: Pick<Bahnsteige, "gefunden" | "steige"> | null | undefined, tagStunden = 24): Bahnsteigzeile[] {
  const liste = (anlagen?.anlagen ?? []).filter((a) => TYPEN.includes(a.typ) && !/lastenaufzug/i.test(a.beschreibung));
  const gruppen: Gruppe[] = [];
  for (const s of steige?.gefunden ? steige.steige : []) {
    const gleise = [...new Set(s.gleise.map((g) => g.toLowerCase()))].sort(nachNummer);
    if (gleise.length) gruppen.push({ gleise, stufen: s.stufenfrei === "false", anlagen: [] });
  }
  const weitere: Gruppe = { gleise: [], stufen: false, anlagen: [] };
  for (const a of liste) {
    const g = gleiseAus(a.beschreibung);
    let zu = gruppen.filter((x) => x.gleise.some((y) => g.includes(y)));
    if (!zu.length && g.length && !steige?.gefunden) {
      // Ohne Bahnsteige der DB bilden die genannten Gleise selbst einen Bahnsteig
      const neu: Gruppe = { gleise: [...g].sort(nachNummer), stufen: false, anlagen: [] };
      gruppen.push(neu);
      zu = [neu];
    }
    for (const x of zu.length ? zu : [weitere]) x.anlagen.push(a);
  }
  gruppen.sort((a, b) => nachNummer(a.gleise[0], b.gleise[0]));
  return [...gruppen, weitere]
    .filter((x) => x.anlagen.length || x.stufen)
    .map((x) => {
      const aufzug = zustand(x.anlagen.filter((a) => a.typ === "Aufzug"), "Aufzug", tagStunden);
      const rolltreppe = zustand(x.anlagen.filter((a) => a.typ === "Rolltreppe"), "Rolltreppe", tagStunden);
      const beide = aufzug?.ganz && rolltreppe?.ganz && aufzug.zahl === 1 && rolltreppe.zahl === 1;
      const texte = beide ? ["Aufzug und Rolltreppe den ganzen Tag außer Betrieb"] : [aufzug?.text, rolltreppe?.text].filter(Boolean);
      if (x.stufen && !texte.length) texte.push("nur über Stufen");
      const stufen = [aufzug?.stufe, rolltreppe?.stufe];
      return {
        name: x.gleise.length ? x.gleise.join("/") : "weitere",
        gleise: x.gleise,
        aufzug, rolltreppe,
        text: texte.join(", "),
        stufe: stufen.includes("schlecht") ? "schlecht" : stufen.includes("zaeh") || x.stufen ? "zaeh" : "gut",
      };
    });
}

const undListe = (teile: string[]) => (teile.length < 2 ? teile.join("") : `${teile.slice(0, -1).join(", ")} und ${teile.at(-1)}`);

/**
 * Die Überschrift über dem Bild, ein Befund aus den Zeilen und den Zahlen je Typ.
 * tagWort: „gestern“, „heute“, „am 3. Dezember“. null, wenn es keine Anlagen gibt.
 */
export function zugangSatz(anlagen: Pick<Anlagen, "typen" | "gefunden"> | null | undefined, zeilen: Bahnsteigzeile[], tagWort: string, tagStunden = 24) {
  const typen = (anlagen?.typen ?? []).filter((t) => t.gesamt > 0);
  if (!anlagen?.gefunden || !typen.length) return null;
  const gleisZeilen = zeilen.filter((z) => z.gleise.length);
  const gleis = (liste: Bahnsteigzeile[]) => `Zu Gleis ${undListe(liste.map((z) => z.name))} fuhr ${tagWort}`;
  // Zuerst Bahnsteige, zu denen den ganzen Tag nichts fuhr, dann die ohne Aufzug, dann die ohne Rolltreppe
  const gar = gleisZeilen.filter((z) => z.aufzug?.ganz && z.rolltreppe?.ganz);
  if (gar.length) return `${gleis(gar)} weder Aufzug noch Rolltreppe.`;
  const ohneAufzug = gleisZeilen.filter((z) => z.aufzug?.ganz);
  if (ohneAufzug.length) return `${gleis(ohneAufzug)} kein Aufzug.`;
  const ohneTreppe = gleisZeilen.filter((z) => z.rolltreppe?.ganz);
  if (ohneTreppe.length) return `${gleis(ohneTreppe)} keine Rolltreppe.`;

  const still = typen.reduce((s, t) => s + t.mit_ausfall, 0);
  const gesamt = typen.reduce((s, t) => s + t.gesamt, 0);
  const Tag = tagWort.charAt(0).toUpperCase() + tagWort.slice(1);
  if (gesamt === 1) return `${Tag} ${still ? "stand" : "lief"} der ${typen[0].typ} ${still ? "zeitweise still" : "durchgehend"}.`;
  if (still) {
    const ganz = typen.reduce((s, t) => s + t.ausfall_stunden, 0) >= still * (tagStunden - 0.5);
    const wort = typen.map((t) => t.mehrzahl).join(" und ");
    return `${Tag} stand${still === 1 ? "" : "en"} ${zahl(still)} der ${zahl(gesamt)} ${wort} ${ganz ? "den ganzen Tag" : "zeitweise"} still.`;
  }
  return `${Tag} liefen alle ${typen.map((t) => `${zahl(t.gesamt)} ${t.gesamt === 1 ? t.typ : t.mehrzahl}`).join(" und ")} durchgehend.`;
}

/** Wie viele Stunden ein Tag für die Ausfälle zählt: heute die Stunden bis `bis` (Ende der Messung), sonst 24. */
export function stundenDesTags(tag: string, bis: string | null | undefined, heute: boolean) {
  if (!heute || !bis) return 24;
  const beginn = Date.parse(`${tag}T00:00:00Z`) - versatzBerlin(new Date(bis)) * 3600e3;
  return Math.max(1, (Date.parse(bis) - beginn) / 3600e3);
}

// Stunden, die Berlin der Weltzeit voraus ist (1 im Winter, 2 im Sommer)
function versatzBerlin(d: Date) {
  const teil = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Berlin", timeZoneName: "shortOffset" }).formatToParts(d).find((p) => p.type === "timeZoneName");
  return Number(teil?.value.replace("GMT", "") || 1);
}
