// Die Verkehrsmittel eines Tages aus GET /muster/zahlen?tag=: wie viele Fahrten, wie weit und wie schnell sie fahren
// und wie pünktlich sie sind, für das Punktbild und den Satz darüber. Dazu die Pünktlichkeit nach Länge der Fahrt.

import type { Frage } from "../../lib/weg.svelte.ts";
import { zahl } from "../../lib/zeit.ts";
import type { Drittel, Gattungszahlen, Laengenstufe } from "../../lib/antworten.ts";

/**
 * Die Gattungen des Servers, zu Verkehrsmitteln zusammengefasst, die man im Alltag kennt.
 * `wer`: so steht das Verkehrsmittel als Subjekt im Satz, `mit`: nach „eine Fahrt …“.
 * Gattungen, die hier fehlen („ohne Zuordnung“), zählen nicht.
 */
export const GRUPPEN = [
  { name: "ICE", wer: "der ICE", mit: "mit dem ICE", aus: ["ICE"] },
  { name: "Intercity und Eurocity", wer: "Intercity und Eurocity", mit: "mit Intercity und Eurocity", aus: ["IC", "EC"] },
  { name: "andere Fernzüge", wer: "andere Fernzüge", mit: "mit anderen Fernzügen", aus: ["Railjet", "Nachtzug", "FlixTrain", "Fernzug sonstige"] },
  { name: "Regionalexpress", wer: "der Regionalexpress", mit: "mit dem Regionalexpress", aus: ["RE"] },
  { name: "Regionalbahn", wer: "die Regionalbahn", mit: "mit der Regionalbahn", aus: ["RB", "Regionalzug sonstige"] },
  { name: "S-Bahn", wer: "die S-Bahn", mit: "mit der S-Bahn", aus: ["S-Bahn"] },
  { name: "U-Bahn", wer: "die U-Bahn", mit: "mit der U-Bahn", aus: ["U-Bahn"] },
  { name: "Straßenbahn", wer: "die Straßenbahn", mit: "mit der Straßenbahn", aus: ["Straßenbahn"] },
  { name: "Bus", wer: "der Bus", mit: "mit dem Bus", aus: ["Bus"] },
  { name: "Fernbus", wer: "der Fernbus", mit: "mit dem Fernbus", aus: ["Fernbus"] },
  { name: "Fähre", wer: "die Fähre", mit: "mit der Fähre", aus: ["Fähre"] },
  { name: "Seilbahn und andere", wer: "Seilbahn und andere", mit: "mit Seilbahn und anderen", aus: ["Seilbahn und Sonstige"] },
];

/** So viele Halte mit Echtzeit braucht ein Verkehrsmittel am Tag, sonst schwankt sein Anteil zu sehr. */
export const MIN_ECHTZEIT = 1000;
/** Für mindestens diesen Teil seiner Halte muss es Echtzeit geben, sonst sagt der Anteil wenig über alle Fahrten. */
export const MIN_ABDECKUNG = 0.5;

// Summe über die Gattungen eines Verkehrsmittels, die das Feld haben; null, wenn keine es hat
const summeVon = (teile: Gattungszahlen[], f: (x: Gattungszahlen) => number) => {
  const mit = teile.filter((x) => Number.isFinite(f(x)));
  return mit.length ? mit.reduce((s, x) => s + f(x), 0) : null;
};
const teilen = (a: number | null, b: number | null) => (a != null && b ? a / b : null);

/** Ein Verkehrsmittel an einem Tag; was die Felder sagen, steht bei verkehrsmittel(). */
export interface Verkehrsmittel {
  name: string; wer: string; mit: string; gattungen: string[]; fahrten: number; halte: number; echtzeit: number; anteil: number;
  km: number | null; kmFahrt: number | null; abstand: number | null; tempo: number | null;
}

/**
 * Die Verkehrsmittel des Tages: [{ name, wer, mit, gattungen, fahrten, halte, echtzeit, anteil, kmFahrt, abstand,
 * tempo }], anteil in Prozent der Halte mit Echtzeit. gattungen: die Gattungen des Servers, die es zusammenfasst.
 * kmFahrt (Kilometer je Fahrt), abstand (Kilometer zwischen zwei Halten) und tempo (km/h laut Fahrplan) sind über die
 * Kilometer der Gattungen gewichtet; null, wenn der Server keine Strecke kennt. Verkehrsmittel mit zu wenig Echtzeit
 * fallen heraus.
 */
export function verkehrsmittel(gattungen: Gattungszahlen[] = []): Verkehrsmittel[] {
  return GRUPPEN.map((g) => {
    const teile = gattungen.filter((x) => g.aus.includes(x.gattung) && x.puenktlichkeit != null);
    const summe = (feld: "mit_echtzeit" | "fahrten" | "halte") => teile.reduce((s, x) => s + (x[feld] || 0), 0);
    const mit = summe("mit_echtzeit");
    const anteil = mit ? teile.reduce((s, x) => s + x.puenktlichkeit! * x.mit_echtzeit, 0) / mit : null;
    // Kilometer, Abschnitte zwischen zwei Halten und Stunden laut Plan lassen sich addieren, Mittelwerte nicht
    const km = (x: Gattungszahlen) => (x.km_geplant! > 0 ? x.km_geplant! : NaN);
    const kmAlle = summeVon(teile, km);
    const kmFahrt = teilen(summeVon(teile, (x) => (x.fahrten_mit_strecke > 0 ? km(x) : NaN)), summeVon(teile, (x) => (km(x) > 0 ? x.fahrten_mit_strecke : NaN)));
    const abstand = teilen(summeVon(teile, (x) => (x.halt_abstand_km! > 0 ? km(x) : NaN)), summeVon(teile, (x) => (x.halt_abstand_km! > 0 ? km(x) / x.halt_abstand_km! : NaN)));
    const tempo = teilen(summeVon(teile, (x) => (x.tempo_kmh! > 0 ? km(x) : NaN)), summeVon(teile, (x) => (x.tempo_kmh! > 0 ? km(x) / x.tempo_kmh! : NaN)));
    return {
      name: g.name, wer: g.wer, mit: g.mit, gattungen: g.aus, fahrten: summe("fahrten"), halte: summe("halte"), echtzeit: mit, anteil,
      km: kmAlle, kmFahrt, abstand, tempo,
    };
  }).filter((v): v is Verkehrsmittel => v.anteil != null && v.fahrten > 0 && v.echtzeit >= MIN_ECHTZEIT && v.echtzeit >= MIN_ABDECKUNG * v.halte);
}

// Unter 10 km mit einer Stelle hinter dem Komma, außer sie ist 0: 4,5 km, 1 km
const kmZahl = (x: number) => zahl(x, x < 10 && Math.round(x * 10) % 10 !== 0 ? 1 : 0);

/** Kilometer in Worten: 541 Kilometer, 4,5 Kilometer, 500 Meter. */
export function kmWort(x: number) {
  if (x < 1) return `${zahl(Math.round(x * 100) * 10)} Meter`;
  return `${kmZahl(x)} Kilometer`;
}

/** Kilometer kurz, für Achsen und Punkte: 541 km, 4,5 km, 1 km, 500 m. */
export function kmKurz(x: number) {
  if (x < 1) return `${zahl(Math.round(x * 100) * 10)} m`;
  return `${kmZahl(x)} km`;
}

export type Massname = "fahrten" | "strecke" | "abstand" | "tempo";
/** Ein Maß; wert und text gelten nur für Verkehrsmittel, die es haben (mitStrecke). */
interface Mass { wahl: string; achse: string; log: boolean; wert: (v: Verkehrsmittel) => number; text: (v: Verkehrsmittel) => string; stufe: (z: number) => string }

/**
 * Wogegen die Pünktlichkeit steht. wahl: Name in der Auswahl, achse: über der senkrechten Achse, log: Zehnerstufen,
 * wert(v): der Wert eines Verkehrsmittels, text(v): der Wert in Worten für Vorleser und beim Zeigen,
 * stufe(z): die Beschriftung der Zehnerstufe 10^z (log) oder des Werts z (sonst).
 */
export const MASSE: Record<Massname, Mass> = {
  fahrten: {
    wahl: "Fahrten", achse: "Fahrten", log: true, wert: (v) => v.fahrten, text: (v) => `${zahl(v.fahrten)} Fahrten`,
    stufe: (z) => ({ 0: "1", 1: "10", 2: "100", 3: "1.000", 4: "10.000", 5: "100.000", 6: "1 Million", 7: "10 Millionen" } as Partial<Record<number, string>>)[z] ?? zahl(10 ** z),
  },
  strecke: { wahl: "Strecke je Fahrt", achse: "Strecke je Fahrt", log: true, wert: (v) => v.kmFahrt!, text: (v) => `${kmKurz(v.kmFahrt!)} je Fahrt`, stufe: (z) => kmKurz(10 ** z) },
  abstand: { wahl: "Abstand der Halte", achse: "Abstand der Halte", log: true, wert: (v) => v.abstand!, text: (v) => `alle ${kmKurz(v.abstand!)} ein Halt`, stufe: (z) => kmKurz(10 ** z) },
  tempo: { wahl: "Tempo", achse: "Tempo laut Fahrplan", log: false, wert: (v) => v.tempo!, text: (v) => `${zahl(v.tempo)} km/h laut Fahrplan`, stufe: (z) => `${zahl(z)} km/h` },
};

/** Das Maß aus der Adresse (gegen=); ohne oder mit einem unbekannten die Fahrten. */
export const massAus = (w: Frage[string]): Massname => (Object.hasOwn(MASSE, String(w)) ? w as Massname : "fahrten");

/** Ob die Verkehrsmittel eine Strecke haben: dann gibt es mehr als die Fahrten zur Wahl. */
export const mitStrecke = (liste: Verkehrsmittel[]) => liste.length > 0 && liste.every((v) => v.kmFahrt != null && v.abstand != null && v.tempo != null);

/** Ränge 1 … n, gleiche Werte teilen sich den mittleren Rang. */
export function raenge(werte: number[]) {
  const folge = werte.map((w, i) => [w, i]).sort((a, b) => a[0] - b[0]);
  const rang = new Array<number>(werte.length);
  for (let i = 0; i < folge.length; ) {
    let j = i;
    while (j + 1 < folge.length && folge[j + 1][0] === folge[i][0]) j++;
    for (let k = i; k <= j; k++) rang[folge[k][1]] = (i + j) / 2 + 1;
    i = j + 1;
  }
  return rang;
}

/** Rangkorrelation nach Spearman zwischen zwei gleich langen Reihen, -1 bis 1; null bei weniger als drei Werten. */
export function rangkorrelation(a: number[], b: number[]) {
  if (a.length < 3 || a.length !== b.length) return null;
  const ra = raenge(a), rb = raenge(b);
  const m = (ra.length + 1) / 2;
  let sab = 0, saa = 0, sbb = 0;
  for (let i = 0; i < ra.length; i++) {
    sab += (ra[i] - m) * (rb[i] - m);
    saa += (ra[i] - m) ** 2;
    sbb += (rb[i] - m) ** 2;
  }
  return saa && sbb ? sab / Math.sqrt(saa * sbb) : null;
}

/** Ab diesem Wert der Rangkorrelation gilt: je mehr davon, desto pünktlicher (oder unpünktlicher). */
export const ZUSAMMENHANG = 0.6;

const mehrzahl = (v: Verkehrsmittel) => v.wer.includes(" und ") || v.name === "andere Fernzüge";
const gross = (s: string) => s[0].toUpperCase() + s.slice(1);

// Überschriften je Maß: [steigt der Wert, steigt die Pünktlichkeit; sinkt sie; kein deutlicher Zusammenhang]
const TITEL = {
  strecke: ["Je weiter die Fahrt, desto pünktlicher", "Je weiter die Fahrt, desto öfter zu spät", "Wie weit eine Fahrt geht, sagt wenig über ihre Pünktlichkeit"],
  abstand: ["Wer selten hält, ist pünktlicher", "Wer selten hält, ist öfter zu spät", "Wie oft gehalten wird, sagt wenig über die Pünktlichkeit"],
  tempo: ["Je schneller, desto pünktlicher", "Je schneller, desto öfter zu spät", "Wie schnell gefahren wird, sagt wenig über die Pünktlichkeit"],
};

/**
 * Überschrift und Satz zu den Verkehrsmitteln: { titel, satz }. `tagImSatz`: „Gestern“, „Am 3. Dezember“ …
 * mass: wogegen die Pünktlichkeit steht (Schlüssel aus MASSE). Hängen beide deutlich zusammen, sagt die Überschrift
 * das; sonst nennt sie das pünktlichste (Fahrten) oder sagt, dass das Maß wenig erklärt.
 */
export function satzVerkehrsmittel(liste: Verkehrsmittel[], tagImSatz: string, { heute = false, mass = "fahrten" }: { heute?: boolean; mass?: Massname } = {}) {
  if (liste.length < 3) return null;
  const m = MASSE[mass] && (mass === "fahrten" || mitStrecke(liste)) ? mass : "fahrten";
  const r = rangkorrelation(liste.map(MASSE[m].wert), liste.map((v) => v.anteil));
  const bisher = heute ? " bisher" : "";
  if (m === "fahrten") {
    const beste = liste.reduce((a, b) => (b.anteil > a.anteil ? b : a));
    const schlechteste = liste.reduce((a, b) => (b.anteil < a.anteil ? b : a));
    const verb = mehrzahl(beste) ? "waren" : "war";
    let titel: string;
    if (r! >= ZUSAMMENHANG) titel = "Wer oft fährt, fährt pünktlicher";
    else if (r! <= -ZUSAMMENHANG) titel = "Wer selten fährt, fährt pünktlicher";
    else titel = `Am pünktlichsten ${verb} ${beste.wer}`;
    const satz = `${tagImSatz} ${verb}${bisher} ${beste.wer} zu ${zahl(beste.anteil)} Prozent pünktlich, `
      + `${schlechteste.wer} nur zu ${zahl(schlechteste.anteil)}.`;
    return { titel, satz };
  }
  const wert = MASSE[m].wert;
  const hoch = liste.reduce((a, b) => (wert(b) > wert(a) ? b : a));
  const tief = liste.reduce((a, b) => (wert(b) < wert(a) ? b : a));
  const titel = TITEL[m][r! >= ZUSAMMENHANG ? 0 : r! <= -ZUSAMMENHANG ? 1 : 2];
  const n = mehrzahl(hoch) ? "en" : "";
  const erst = {
    strecke: `${tagImSatz} ging eine Fahrt ${hoch.mit} im Schnitt ${kmWort(hoch.kmFahrt!)} weit, ${tief.mit} ${kmWort(tief.kmFahrt!)}.`,
    abstand: `${tagImSatz} hielt${n} ${hoch.wer} im Schnitt alle ${kmWort(hoch.abstand!)}, ${tief.wer} alle ${kmWort(tief.abstand!)}.`,
    tempo: `${tagImSatz} kam${n} ${hoch.wer} laut Fahrplan samt Halten auf ${zahl(hoch.tempo)} km/h, ${tief.wer} auf ${zahl(tief.tempo)}.`,
  }[m];
  const dann = `${gross(hoch.wer)} ${mehrzahl(hoch) ? "waren" : "war"}${bisher} zu ${zahl(hoch.anteil)} Prozent pünktlich, ${tief.wer} zu ${zahl(tief.anteil)}.`;
  return { titel, satz: `${erst} ${dann}` };
}

// ---------- Pünktlichkeit nach Länge der Fahrt ----------

/** Der Name einer Stufe der Länge in der Liste: „unter 5 km“, „5 bis 20 km“, „ab 150 km“. */
export function stufenName(s: Laengenstufe) {
  if (!s.von_km) return `unter ${zahl(s.bis_km)} km`;
  if (s.bis_km == null) return `ab ${zahl(s.von_km)} km`;
  return `${zahl(s.von_km)} bis ${zahl(s.bis_km)} km`;
}

// Dieselbe Stufe im Satz, nach „auf“
function stufenSatz(s: Laengenstufe) {
  if (!s.von_km) return `Fahrten unter ${zahl(s.bis_km)} Kilometern`;
  if (s.bis_km == null) return `Fahrten ab ${zahl(s.von_km)} Kilometern`;
  return `Fahrten von ${zahl(s.von_km)} bis ${zahl(s.bis_km)} Kilometern`;
}

/** So viele Prozentpunkte Unterschied gelten als Antwort auf „Je länger, desto später?“. */
export const DEUTLICH = 3;

/**
 * Pünktlichkeit nach Länge der Fahrt (laengen_stufen): { titel, satz, zeilen: [{ name, wert }] } oder null, wenn
 * weniger als drei Stufen genug gemeldete Halte haben.
 */
export function laengen(stufen: Laengenstufe[] | null | undefined = [], tagImSatz: string, { heute = false } = {}) {
  const z = (stufen ?? []).filter((s): s is Laengenstufe & { puenktlichkeit: number } => s.puenktlichkeit != null && s.mit_echtzeit >= MIN_ECHTZEIT);
  if (z.length < 3) return null;
  const erste = z[0], letzte = z.at(-1)!;
  const unterschied = erste.puenktlichkeit - letzte.puenktlichkeit;
  const faellt = z.every((s, i) => i === 0 || s.puenktlichkeit <= z[i - 1].puenktlichkeit);
  const antwort = unterschied >= DEUTLICH ? (faellt ? "Ja." : "Meist.") : unterschied <= -DEUTLICH ? "Nein, eher umgekehrt." : "Kaum.";
  const satz = `${antwort} ${tagImSatz} waren${heute ? " bisher" : ""} auf ${stufenSatz(erste)} ${zahl(erste.puenktlichkeit)} Prozent der Halte `
    + `pünktlich, auf ${stufenSatz(letzte)} ${zahl(letzte.puenktlichkeit)}.`;
  return { titel: "Je länger die Fahrt, desto später?", satz, zeilen: z.map((s) => ({ name: stufenName(s), wert: s.puenktlichkeit })) };
}

const DRITTEL: [Drittel["drittel"], string][] = [["anfang", "Anfang"], ["mitte", "Mitte"], ["ende", "Ende"]];

/**
 * Pünktlichkeit nach Lage des Halts in der Fahrt (drittel: anfang, mitte, ende): { titel, satz, zeilen } oder null,
 * wenn ein Drittel fehlt oder zu wenig gemeldete Halte hat. Die Überschrift nennt das Drittel mit der geringsten
 * Pünktlichkeit, wenn es deutlich darunter liegt.
 */
export function drittelBild(drittel: Drittel[] | null | undefined = [], tagImSatz: string, { heute = false } = {}) {
  const teile = DRITTEL.map(([k]) => (drittel ?? []).find((x): x is Drittel & { puenktlichkeit: number } => x.drittel === k && x.puenktlichkeit != null && x.mit_echtzeit >= MIN_ECHTZEIT));
  if (!teile.every((x) => x !== undefined)) return null;
  const [anfang, , ende] = teile;
  const schlecht = teile.reduce((a, b) => (b.puenktlichkeit < a.puenktlichkeit ? b : a));
  const gut = teile.reduce((a, b) => (b.puenktlichkeit > a.puenktlichkeit ? b : a));
  const wo = { anfang: "Am Anfang", mitte: "In der Mitte", ende: "Am Ende" }[schlecht.drittel];
  const titel = gut.puenktlichkeit - schlecht.puenktlichkeit >= DEUTLICH
    ? `${wo} der Fahrt ist die Verspätung am größten`
    : "Vom Anfang bis zum Ende der Fahrt bleibt die Pünktlichkeit fast gleich";
  const satz = `${tagImSatz} waren Bus und Bahn${heute ? " bisher" : ""} im ersten Drittel einer Fahrt bei ${zahl(anfang.puenktlichkeit)} `
    + `Prozent der Halte pünktlich, im letzten bei ${zahl(ende.puenktlichkeit)}.`;
  return { titel, satz, zeilen: teile.map((x, i) => ({ name: DRITTEL[i][1], wert: x.puenktlichkeit })) };
}

// ---------- Namen an den Punkten ----------

// Schätzung der Textbreite für Poppins in 13 px, wo nichts misst (Tests): so breit ist ein Zeichen im Schnitt
const ZEICHEN = 7.4;
const geschaetzt = (t: string) => t.length * ZEICHEN;
const HOEHE = 16;
// Abstand des Namens vom Rand seines Punkts; mit Strich etwas mehr, damit der Strich zu sehen ist
const NEBEN = 6, MIT_STRICH = 16;

type Kasten = { x: number; y: number; b: number; h: number };
type Platz = Kasten & { anker: "start" | "middle" | "end" };
interface Rahmen { links: number; rechts: number; oben: number; unten: number }
interface Strich { x1: number; y1: number; x2: number; y2: number }
/** Ein Punkt im Bild; wer mehr Fahrten hat, bekommt zuerst einen Platz für seinen Namen. */
interface Bildpunkt { name: string; cx: number; cy: number; r: number; fahrten?: number }
type Beschriftet<P> = P & { tx: number | null; ty: number | null; anker: Platz["anker"]; strich: Strich | null };
/** Wie breit ein Name gesetzt ist, in Pixeln. */
export type Textbreite = (text: string) => number;

const ueberlappt = (a: Kasten, b: Kasten) => a.x < b.x + b.b && b.x < a.x + a.b && a.y < b.y + b.h && b.y < a.y + a.h;

// Punkte entlang einer Strecke, um zu prüfen, ob sie einen Kasten oder einen Punkt trifft
const entlang = (l: Strich, n = 16) => Array.from({ length: n + 1 }, (_, i) => ({ x: l.x1 + ((l.x2 - l.x1) * i) / n, y: l.y1 + ((l.y2 - l.y1) * i) / n }));
const imKasten = (p: { x: number; y: number }, k: Kasten) => p.x > k.x && p.x < k.x + k.b && p.y > k.y && p.y < k.y + k.h;

/**
 * Wo die Namen neben den Punkten stehen. Zuerst direkt rechts oder links auf Höhe des Punkts; wo dort kein Platz ist,
 * höher, tiefer, darüber oder darunter mit einem Strich zum Punkt, damit klar bleibt, wem der Name gehört.
 * punkte: [{ name, cx, cy, r }]; rahmen: { links, rechts, oben, unten } in Pixeln; breite(name): wie breit der Name
 * gesetzt ist (im Browser gemessen, sonst geschätzt). Ergebnis: dieselben Punkte mit { tx, ty, anker, strich } für das Textelement (ty ist die Grundlinie, anker start, end oder middle); strich:
 * { x1, y1, x2, y2 } oder null. Wer mehr Fahrten hat, sucht sich zuerst einen Platz; bleibt einer ohne, beginnt die
 * Suche mit ihm noch einmal. Findet ein Name gar keinen, entfällt er (tx null): Text auf Text liest niemand. Der Punkt
 * nennt ihn beim Zeigen (title).
 */
export function beschrifte<P extends Bildpunkt>(punkte: P[], rahmen: Rahmen, breite: Textbreite = geschaetzt): Beschriftet<P>[] {
  const folge = punkte.map((_, i) => i).sort((i, j) => (punkte[j].fahrten ?? 0) - (punkte[i].fahrten ?? 0));
  let beste: { lage: Beschriftet<P>[]; wert: number } | null = null, vorn: number[] = [];
  for (let runde = 0; runde <= punkte.length; runde++) {
    const lage = platziere(punkte, rahmen, folge, vorn, breite);
    const fehlen = lage.map((l, i) => (l.tx == null ? i : -1)).filter((i) => i >= 0);
    const wert = fehlen.length * 1000 + lage.filter((l) => l.strich).length;
    if (!beste || wert < beste.wert) beste = { lage, wert };
    if (!fehlen.length) break;
    const neu = fehlen.filter((i) => !vorn.includes(i));
    if (!neu.length) break; // die Fehlenden suchten schon zuerst: eine andere Reihenfolge hilft nicht
    vorn = [...vorn, ...neu];
  }
  return beste!.lage;
}

// Ein Durchgang: die Punkte in dieser Reihenfolge, jeder nimmt den ersten freien Platz. Die Punkte in `vorn` suchen
// zuerst, neben sich und mit Strich, danach die übrigen.
function platziere<P extends Bildpunkt>(punkte: P[], rahmen: Rahmen, folge: number[], vorn: number[], breite: Textbreite): Beschriftet<P>[] {
  const flecken = punkte.map((p) => ({ x: p.cx - p.r - 2, y: p.cy - p.r - 2, b: 2 * p.r + 4, h: 2 * p.r + 4 }));
  const namen: Kasten[] = [], striche: Strich[] = [];
  const imRahmen = (v: Kasten) => v.x >= rahmen.links && v.x + v.b <= rahmen.rechts && v.y >= rahmen.oben && v.y + v.h <= rahmen.unten;
  // Ein Punkt, der den eigenen überdeckt, sperrt nur sich selbst, nicht den Rand um sich: sonst fände neben dem Paar keiner Platz
  const deckt = (i: number, j: number) => Math.hypot(punkte[i].cx - punkte[j].cx, punkte[i].cy - punkte[j].cy) < punkte[i].r + punkte[j].r;
  const genau = punkte.map((p) => ({ x: p.cx - p.r, y: p.cy - p.r, b: 2 * p.r, h: 2 * p.r }));
  const frei = (v: Kasten, i: number) => imRahmen(v) && !flecken.some((k, j) => j !== i && ueberlappt(v, deckt(i, j) ? genau[j] : k)) && !namen.some((k) => ueberlappt(v, k))
    && !striche.some((l) => entlang(l).some((q) => imKasten(q, v)));
  const lage = new Array<Beschriftet<P>>(punkte.length);
  const setze = (i: number, v: Platz, strich: Strich | null = null) => {
    namen.push(v);
    if (strich) striche.push(strich);
    const tx = v.anker === "start" ? v.x : v.anker === "end" ? v.x + v.b : v.x + v.b / 2;
    lage[i] = { ...punkte[i], tx, ty: v.y + 12, anker: v.anker, strich };
  };

  const rest = folge.filter((i) => !vorn.includes(i));
  for (const gruppe of [vorn, rest]) {
    // 1. Direkt neben dem Punkt, auf seiner Höhe
    for (const i of gruppe) {
      const p = punkte[i], b = breite(p.name);
      const v = ([
        { x: p.cx + p.r + NEBEN, y: p.cy - HOEHE / 2, b, h: HOEHE, anker: "start" },
        { x: p.cx - p.r - NEBEN - b, y: p.cy - HOEHE / 2, b, h: HOEHE, anker: "end" },
      ] as Platz[]).find((k) => frei(k, i));
      if (v) setze(i, v);
    }

    // 2. Mit Strich zum Punkt; der Strich kreuzt weder fremde Punkte noch Namen
    for (const i of gruppe) {
      if (lage[i]) continue;
      const p = punkte[i], b = breite(p.name);
      // Erst nah am Punkt: höher oder tiefer daneben, darüber oder darunter; dann mit längerem Strich weiter weg
      const plaetze: Platz[] = [];
      for (const weit of [MIT_STRICH, 2.5 * MIT_STRICH, 4.5 * MIT_STRICH, 7 * MIT_STRICH, 10 * MIT_STRICH]) {
        for (let k = weit === MIT_STRICH ? 1 : 0; k <= 8; k++) {
          for (const dy of k ? [-k, k] : [0]) {
            for (const anker of ["start", "end"] as const) {
              const x = anker === "start" ? p.cx + p.r + weit : p.cx - p.r - weit - b;
              plaetze.push({ x, y: p.cy - HOEHE / 2 + dy * (HOEHE + 2), b, h: HOEHE, anker });
            }
          }
        }
        plaetze.push({ x: p.cx - b / 2, y: p.cy - p.r - weit - HOEHE, b, h: HOEHE, anker: "middle" });
        plaetze.push({ x: p.cx - b / 2, y: p.cy + p.r + weit, b, h: HOEHE, anker: "middle" });
      }
      let gefunden: [Platz, Strich] | null = null;
      for (const v of plaetze) {
        if (!frei(v, i)) continue;
        // Vom Rand des Punkts zur Mitte der Kante des Namens, die ihm zugewandt ist
        const [zx, zy] = v.anker === "start" ? [v.x - 3, v.y + HOEHE / 2] : v.anker === "end" ? [v.x + v.b + 3, v.y + HOEHE / 2]
          : [p.cx, v.y < p.cy ? v.y + HOEHE + 1 : v.y - 1];
        const w = Math.hypot(zx - p.cx, zy - p.cy);
        const strich = { x1: p.cx + ((zx - p.cx) / w) * (p.r + 1), y1: p.cy + ((zy - p.cy) / w) * (p.r + 1), x2: zx, y2: zy };
        // Punkte, die diesen überdecken, kreuzt jeder Strich von ihm; sie zählen nicht
        const trifft = entlang(strich).some((q) => punkte.some((o, j) => j !== i && Math.hypot(o.cx - p.cx, o.cy - p.cy) > p.r + o.r
            && Math.hypot(q.x - o.cx, q.y - o.cy) < o.r + 2)
          || namen.some((n) => imKasten(q, n)));
        if (!trifft) { gefunden = [v, strich]; break; }
      }
      if (gefunden) setze(i, ...gefunden);
      else lage[i] = { ...p, tx: null, ty: null, anker: "start", strich: null };
    }
  }
  return lage;
}

// ---------- Das Punktbild ----------

/**
 * Maße des Punktbilds in Pixeln: Höhe, Rand links (Achsenschrift), oben, unten und Halbmesser der Punkte. Auf schmalen
 * Schirmen ist das Bild höher, damit die Punkte und ihre Namen nicht zusammenrücken (hoehe).
 */
export const BILD = { H: 340, L: 76, O: 36, U: 44, R: 9 };
export const hoehe = (B: number) => (B < 420 ? 440 : BILD.H);

/**
 * Alles, was das Punktbild zeichnet, für eine Breite B (breite wie bei beschrifte): { H, achseY, achse, marken, yMarke, lage }.
 * achseY: senkrechte Achse ({ log, von, bis, marken }: Zehnerstufen oder gleichmäßig ab 0), achse: Prozent von bis 100,
 * marken: Prozentmarken, yMarke(z): Höhe einer Marke, lage: die Punkte mit Namen aus beschrifte().
 */
export function punktbild(liste: Verkehrsmittel[], mass: Massname, B: number, breite: Textbreite = geschaetzt) {
  const m = MASSE[mass] ?? MASSE.fahrten;
  const { L, O, U, R } = BILD;
  const H = hoehe(B);
  const w = liste.map(m.wert);
  let achseY: { log: boolean; von: number; bis: number; marken: number[] };
  if (m.log) {
    const lg = w.map((x) => Math.log10(x));
    const von = Math.floor(Math.min(...lg)), bis = Math.max(Math.ceil(Math.max(...lg)), von + 1);
    achseY = { log: true, von, bis, marken: Array.from({ length: bis - von + 1 }, (_, i) => von + i) };
  } else {
    const schritt = Math.max(...w) > 100 ? 40 : 20;
    const bis = Math.ceil(Math.max(...w) / schritt) * schritt;
    achseY = { log: false, von: 0, bis, marken: Array.from({ length: bis / schritt + 1 }, (_, i) => i * schritt) };
  }
  const yMarke = (z: number) => O + ((achseY.bis - z) / (achseY.bis - achseY.von)) * (H - U - O);
  const y = (v: number) => yMarke(achseY.log ? Math.log10(v) : v);
  // Prozentachse: von einer Zehnerstelle unter dem kleinsten Wert bis 100
  const achse = { von: Math.max(0, Math.floor((Math.min(...liste.map((v) => v.anteil)) - 2) / 10) * 10), bis: 100 };
  const x = (p: number) => L + 12 + ((p - achse.von) / (achse.bis - achse.von)) * (B - L - 12 - R - 4);
  const schritt = achse.bis - achse.von > 30 && B < 420 ? 20 : 10;
  const marken: number[] = [];
  for (let p = achse.bis; p >= achse.von; p -= schritt) marken.unshift(p);
  const lage = beschrifte(liste.map((v) => ({ ...v, cx: x(v.anteil), cy: y(m.wert(v)), r: R })), { links: L, rechts: B, oben: 0, unten: H - U + 4 }, breite);
  return { H, achseY, achse, marken, x, yMarke, lage };
}
