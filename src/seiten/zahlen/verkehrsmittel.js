// Die Verkehrsmittel eines Tages aus GET /muster/zahlen?tag=: wie viele Fahrten und wie pünktlich, für das Punktbild
// und den Satz darüber.

import { zahl } from "../../lib/zeit.js";

/**
 * Die Gattungen des Servers, zu Verkehrsmitteln zusammengefasst, die man im Alltag kennt.
 * `wer`: so steht das Verkehrsmittel als Subjekt im Satz. Gattungen, die hier fehlen („ohne Zuordnung“), zählen nicht.
 */
export const GRUPPEN = [
  { name: "ICE", wer: "der ICE", aus: ["ICE"] },
  { name: "Intercity und Eurocity", wer: "Intercity und Eurocity", aus: ["IC", "EC"] },
  { name: "andere Fernzüge", wer: "andere Fernzüge", aus: ["Railjet", "Nachtzug", "FlixTrain", "Fernzug sonstige"] },
  { name: "Regionalexpress", wer: "der Regionalexpress", aus: ["RE"] },
  { name: "Regionalbahn", wer: "die Regionalbahn", aus: ["RB", "Regionalzug sonstige"] },
  { name: "S-Bahn", wer: "die S-Bahn", aus: ["S-Bahn"] },
  { name: "U-Bahn", wer: "die U-Bahn", aus: ["U-Bahn"] },
  { name: "Straßenbahn", wer: "die Straßenbahn", aus: ["Straßenbahn"] },
  { name: "Bus", wer: "der Bus", aus: ["Bus"] },
  { name: "Fernbus", wer: "der Fernbus", aus: ["Fernbus"] },
  { name: "Fähre", wer: "die Fähre", aus: ["Fähre"] },
  { name: "Seilbahn und andere", wer: "Seilbahn und andere", aus: ["Seilbahn und Sonstige"] },
];

/** So viele Halte mit Echtzeit braucht ein Verkehrsmittel am Tag, sonst schwankt sein Anteil zu sehr. */
export const MIN_ECHTZEIT = 1000;
/** Für mindestens diesen Teil seiner Halte muss es Echtzeit geben, sonst sagt der Anteil wenig über alle Fahrten. */
export const MIN_ABDECKUNG = 0.5;

/**
 * Die Verkehrsmittel des Tages: [{ name, wer, gattungen, fahrten, halte, mit, anteil }], anteil in Prozent der Halte mit
 * Echtzeit. gattungen: die Gattungen des Servers, die es zusammenfasst.
 * Verkehrsmittel mit zu wenig Echtzeit fallen heraus.
 */
export function verkehrsmittel(gattungen = []) {
  return GRUPPEN.map((g) => {
    const teile = gattungen.filter((x) => g.aus.includes(x.gattung) && x.puenktlichkeit != null);
    const summe = (feld) => teile.reduce((s, x) => s + (x[feld] || 0), 0);
    const mit = summe("mit_echtzeit");
    const anteil = mit ? teile.reduce((s, x) => s + x.puenktlichkeit * x.mit_echtzeit, 0) / mit : null;
    return { name: g.name, wer: g.wer, gattungen: g.aus, fahrten: summe("fahrten"), halte: summe("halte"), mit, anteil };
  }).filter((v) => v.anteil != null && v.fahrten > 0 && v.mit >= MIN_ECHTZEIT && v.mit >= MIN_ABDECKUNG * v.halte);
}

/** Ränge 1 … n, gleiche Werte teilen sich den mittleren Rang. */
export function raenge(werte) {
  const folge = werte.map((w, i) => [w, i]).sort((a, b) => a[0] - b[0]);
  const rang = new Array(werte.length);
  for (let i = 0; i < folge.length; ) {
    let j = i;
    while (j + 1 < folge.length && folge[j + 1][0] === folge[i][0]) j++;
    for (let k = i; k <= j; k++) rang[folge[k][1]] = (i + j) / 2 + 1;
    i = j + 1;
  }
  return rang;
}

/** Rangkorrelation nach Spearman zwischen zwei gleich langen Reihen, -1 bis 1; null bei weniger als drei Werten. */
export function rangkorrelation(a, b) {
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

/** Ab diesem Wert der Rangkorrelation gilt: je mehr Fahrten, desto pünktlicher. */
export const ZUSAMMENHANG = 0.6;

/**
 * Überschrift und Satz zu den Verkehrsmitteln: { titel, satz }. `tagImSatz`: „Gestern“, „Am 3. Dezember“ …
 * Hängen Fahrten und Pünktlichkeit deutlich zusammen, sagt die Überschrift das; sonst nennt sie das pünktlichste.
 */
export function satzVerkehrsmittel(liste, tagImSatz, { heute = false } = {}) {
  if (liste.length < 3) return null;
  const r = rangkorrelation(liste.map((v) => v.fahrten), liste.map((v) => v.anteil));
  const beste = liste.reduce((a, b) => (b.anteil > a.anteil ? b : a));
  const schlechteste = liste.reduce((a, b) => (b.anteil < a.anteil ? b : a));
  const verb = beste.wer.includes(" und ") || beste.name === "andere Fernzüge" ? "waren" : "war";
  let titel;
  if (r >= ZUSAMMENHANG) titel = "Wer oft fährt, fährt pünktlicher";
  else if (r <= -ZUSAMMENHANG) titel = "Wer selten fährt, fährt pünktlicher";
  else titel = `Am pünktlichsten ${verb} ${beste.wer}`;
  const satz = `${tagImSatz} ${verb}${heute ? " bisher" : ""} ${beste.wer} zu ${zahl(beste.anteil)} Prozent pünktlich, `
    + `${schlechteste.wer} nur zu ${zahl(schlechteste.anteil)}.`;
  return { titel, satz };
}

// Schätzung der Textbreite für Poppins in 13 px: so breit ist ein Zeichen im Mittel
const ZEICHEN = 7.4;
const HOEHE = 16;

const flaeche = (a, b) => Math.max(0, Math.min(a.x + a.b, b.x + b.b) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
const ueberlappt = (a, b) => a.x < b.x + b.b && b.x < a.x + a.b && a.y < b.y + b.h && b.y < a.y + a.h;

/**
 * Wo die Namen neben den Punkten stehen: rechts, links, darüber oder darunter, je nachdem, wo Platz ist.
 * punkte: [{ name, cx, cy, r }]; rahmen: { links, rechts, oben, unten } in Pixeln. Ergebnis: dieselben Punkte mit
 * { tx, ty, anker } für das Textelement (ty ist die Grundlinie). Wer mehr Fahrten hat, sucht sich zuerst einen Platz.
 */
export function beschrifte(punkte, rahmen) {
  const belegt = punkte.map((p) => ({ x: p.cx - p.r - 2, y: p.cy - p.r - 2, b: 2 * p.r + 4, h: 2 * p.r + 4 }));
  const reihenfolge = punkte.map((p, i) => i).sort((i, j) => (punkte[j].fahrten ?? 0) - (punkte[i].fahrten ?? 0));
  const lage = new Array(punkte.length);
  for (const i of reihenfolge) {
    const p = punkte[i];
    const b = p.name.length * ZEICHEN;
    const a = p.r + 6;
    const vorschlaege = [
      { x: p.cx + a, y: p.cy - HOEHE / 2, anker: "start" },
      { x: p.cx - a - b, y: p.cy - HOEHE / 2, anker: "end" },
      { x: p.cx + a - 4, y: p.cy - p.r - HOEHE, anker: "start" },
      { x: p.cx + a - 4, y: p.cy + p.r, anker: "start" },
      { x: p.cx - a - b + 4, y: p.cy - p.r - HOEHE, anker: "end" },
      { x: p.cx - a - b + 4, y: p.cy + p.r, anker: "end" },
    ].map((v) => ({ ...v, b, h: HOEHE }));
    const imRahmen = (v) => v.x >= rahmen.links && v.x + v.b <= rahmen.rechts && v.y >= rahmen.oben && v.y + v.h <= rahmen.unten;
    const eigen = belegt[i];
    const namen = belegt.slice(punkte.length);
    const randVon = (v) => belegt.slice(0, punkte.length).reduce((s, k) => (k === eigen ? s : s + flaeche(v, k)), 0);
    // Zuerst ein ganz freier Platz, sonst einer, der keinen Namen und möglichst wenig vom Rand fremder Punkte deckt.
    // Geht beides nicht, entfällt der Name: Text auf Text liest niemand. Der Punkt nennt ihn beim Zeigen (title).
    const wahl = vorschlaege.find((v) => imRahmen(v) && !belegt.some((k) => k !== eigen && ueberlappt(v, k)))
      ?? vorschlaege.filter((v) => imRahmen(v) && !namen.some((k) => ueberlappt(v, k))).sort((u, v) => randVon(u) - randVon(v))[0];
    if (!wahl) { lage[i] = { ...p, tx: null, ty: null, anker: "start" }; continue; }
    belegt.push(wahl);
    lage[i] = { ...p, tx: wahl.anker === "start" ? wahl.x : wahl.x + wahl.b, ty: wahl.y + 12, anker: wahl.anker };
  }
  return lage;
}
