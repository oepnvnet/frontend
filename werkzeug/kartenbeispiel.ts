// Erfundene Fahrzeuge in der Form der Server-Antworten (state.md, "Live vehicle map: server contract"), nur für das
// Entwickeln, die Tests und die Messung der Karte. Kommt nie in die gebaute Seite: Der Entwicklungsserver beantwortet
// /karte/fahrzeuge und /karte/fahrzeug damit nur, wenn OEPNV_KARTE=beispiel gesetzt ist.
//
// Die Welt ist fest: Linien zwischen echten Orten (aus src/seiten/karte/orte.json), auf denen Fahrten im Takt
// fahren, seit einem festen Anfang und ohne Ende. Jede Frage zur selben Zeit bekommt dieselbe Antwort, und ein
// Fahrzeug ist von Stand zu Stand dasselbe.

import { kodiere } from "../src/seiten/karte/kacheln.ts";
import type { Fahrzeugklasse } from "@oepnvnet/style";
import type { Fahrzeugbein, Fahrzeugkachel, Kartenfahrzeug, Kartenhalt, Kartenzelle } from "../src/lib/antworten.ts";
import type { Suchort } from "../src/seiten/karte/suche.ts";

type Spanne = [von: number, bis: number];
type Punkt = [lon: number, lat: number];
type Zufall = () => number;
/** Eine Linie; dauer: Sekunden je Abschnitt, halt: Sekunden je Halt, abstand: Sekunden zwischen zwei Fahrten. */
interface Linie {
  nr: number; klasse: Fahrzeugklasse; art: string; linie: string; betreiber: string; stopps: { id: string; lon: number; lat: number }[];
  wege: { schluessel: string; punkte: string; laenge: number; tempo: number[] }[]; dauer: number[]; halt: number; ganzeFahrt: number; abstand: number;
}
interface Welt { linien: Linie[]; halte: Record<string, Kartenhalt> }
/** Die Zeiten an einem Halt in Unix-Sekunden; an fehlt am ersten, ab am letzten. */
interface Haltzeit { an_soll: number | null; ab_soll: number | null; an: number | null; ab: number | null }

const KLASSEN: Record<Fahrzeugklasse, [anteil: number, kmh: number, abstand: Spanne, halte: Spanne, jeLinie: Spanne, arten: string[]]> = {
  //            Anteil, km/h, Abstand der Halte km, Halte, Fahrzeuge je Linie, Arten
  zug: [0.12, 95, [12, 45], [5, 12], [2, 5], ["ICE", "IC", "RE", "RB", "RE", "RB"]],
  sbahn: [0.1, 42, [1.8, 4], [8, 16], [4, 8], ["S-Bahn"]],
  stadtbahn: [0.15, 21, [0.45, 0.9], [12, 22], [4, 9], ["Straßenbahn", "U-Bahn", "Straßenbahn"]],
  bus: [0.6, 18, [0.3, 0.75], [10, 26], [2, 6], ["Bus"]],
  faehre: [0.01, 18, [2, 6], [2, 4], [1, 2], ["Fähre"]],
  sonst: [0.02, 18, [0.4, 0.8], [8, 14], [2, 3], ["Bus"]],
};
const BETREIBER = ["DB Regio", "DB Fernverkehr", "Stadtwerke", "Verkehrsbetriebe", "Regionalverkehr"];
const TAKT_S = 30;

function zufall(saat: number): Zufall {
  let a = saat >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const streu = (r: Zufall, [a, b]: Spanne) => a + r() * (b - a);
// Tempo eines Wegs wie vom Server (Meter und km/h im Wechsel): Busse und Bahnen in der Stadt wechseln zwischen 30 und 50
// (Bahnen bis 70), Züge fahren schnell mit langsamen Stücken an den Bahnhöfen
const TEMPI: Record<Fahrzeugklasse, number[]> = { zug: [80, 160, 120], sbahn: [60, 100], stadtbahn: [30, 50, 70], bus: [30, 50, 50, 70], faehre: [20], sonst: [30, 50] };
function tempoVon(r: Zufall, klasse: Fahrzeugklasse, meter: number) {
  const tempi = TEMPI[klasse], teile = 1 + Math.floor(r() * 3), aus: number[] = [];
  for (let i = 0; i < teile; i++) aus.push(Math.round(meter / teile), tempi[Math.floor(r() * tempi.length)]);
  return aus;
}
const ganz = (r: Zufall, [a, b]: Spanne) => Math.floor(a + r() * (b - a + 1));
const km = ([lon1, lat1]: Punkt, [lon2, lat2]: Punkt) => Math.hypot((lon2 - lon1) * 111.32 * Math.cos(((lat1 + lat2) / 2) * Math.PI / 180), (lat2 - lat1) * 110.57);
const versetze = ([lon, lat]: Punkt, dx: number, dy: number): Punkt => [lon + dx / (111.32 * Math.cos(lat * Math.PI / 180)), lat + dy / 110.57];

/** Baut die Welt: anzahl Fahrzeuge (ungefähr) zu jeder Zeit. orte: [[Name, lon, lat, Einwohner], …]. */
export function baueWelt(orte: Suchort[], anzahl = 5000, saat = 7): Welt {
  const r = zufall(saat);
  const gross = orte.slice(0, 80), alle = orte.slice(0, 1500);
  const gewichtet = (liste: Suchort[]) => { const summe = liste.reduce((s, o) => s + Math.sqrt(o[3]), 0); return () => { let x = r() * summe; for (const o of liste) { x -= Math.sqrt(o[3]); if (x <= 0) return o; } return liste[0]; }; };
  const ziehGross = gewichtet(gross), ziehAlle = gewichtet(alle);
  const linien: Linie[] = [], halte: Welt["halte"] = {};
  let fahrzeuge = 0, nr = 0;
  while (fahrzeuge < anzahl) {
    const x = r();
    let klasse: Fahrzeugklasse = "bus", summe = 0;
    for (const [k, v] of Object.entries(KLASSEN) as [Fahrzeugklasse, (typeof KLASSEN)[Fahrzeugklasse]][]) { summe += v[0]; if (x < summe) { klasse = k; break; } }
    const [, kmh, abstand, zahl, jeLinie, arten] = KLASSEN[klasse];
    const ort = klasse === "zug" || klasse === "bus" || klasse === "sonst" ? (klasse === "zug" ? ziehAlle() : ziehAlle()) : ziehGross();
    let punkt: Punkt = klasse === "zug" ? [ort[1], ort[2]] : versetze([ort[1], ort[2]], streu(r, [-2, 2]), streu(r, [-2, 2]));
    let richtung = r() * Math.PI * 2;
    const stopps: Linie["stopps"] = [];
    const n = ganz(r, zahl);
    for (let i = 0; i < n; i++) {
      const id = `h${nr}-${i}`;
      let name = `${ort[0]}, Halt ${i + 1}`;
      if (klasse === "zug") {
        // Züge fahren von Ort zu Ort: der nächste Ort in etwa der Richtung
        const naechster = alle.filter((o) => { const d = km(punkt, [o[1], o[2]]); return d > abstand[0] && d < abstand[1]; })
          .sort((a, b) => Math.abs(Math.atan2(a[2] - punkt[1], a[1] - punkt[0]) - richtung) - Math.abs(Math.atan2(b[2] - punkt[1], b[1] - punkt[0]) - richtung))[0];
        if (i > 0 && naechster) { punkt = [naechster[1], naechster[2]]; name = naechster[0] + " Hbf"; richtung = richtung * 0.7 + 0.3 * Math.atan2(naechster[2] - stopps.at(-1)!.lat, naechster[1] - stopps.at(-1)!.lon); }
        else if (i === 0) name = ort[0] + " Hbf";
        else break;
      } else if (i > 0) {
        richtung += streu(r, [-0.5, 0.5]);
        const d = streu(r, abstand);
        punkt = versetze(punkt, Math.cos(richtung) * d, Math.sin(richtung) * d);
      }
      halte[id] = { name, lon: +punkt[0].toFixed(6), lat: +punkt[1].toFixed(6) };
      stopps.push({ id, lon: punkt[0], lat: punkt[1] });
    }
    if (stopps.length < 2) continue;
    // Wege zwischen den Halten: geschwungen, mit Zwischenpunkten
    const wege: Linie["wege"] = [];
    for (let i = 0; i + 1 < stopps.length; i++) {
      const a: Punkt = [stopps[i].lon, stopps[i].lat], b: Punkt = [stopps[i + 1].lon, stopps[i + 1].lat];
      const d = km(a, b), k = 2 + Math.min(10, Math.ceil(d / 2));
      const bogen = streu(r, [-0.12, 0.12]) * d;
      const pts: Punkt[] = [];
      for (let j = 0; j <= k; j++) {
        const u = j / k, quer = Math.sin(u * Math.PI) * bogen;
        const nx = -(b[1] - a[1]), ny = b[0] - a[0], l = Math.hypot(nx, ny) || 1;
        const p: Punkt = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
        pts.push(versetze(p, (nx / l) * quer, (ny / l) * quer));
      }
      const laenge = d * (1 + Math.abs(bogen) / d / 3);
      wege.push({ schluessel: `w${nr}-${i}`, punkte: kodiere(pts), laenge, tempo: tempoVon(zufall(nr * 1009 + i), klasse, laenge * 1000) }); // eigene Folge: die Welt bleibt dieselbe
    }
    const art = arten[Math.floor(r() * arten.length)];
    const linienName = klasse === "zug" ? `${art} ${ganz(r, [1, 99])}` : klasse === "sbahn" ? `S${ganz(r, [1, 9])}` : klasse === "stadtbahn" ? `${art === "U-Bahn" ? "U" : ""}${ganz(r, [1, 19])}` : String(ganz(r, [100, 899]));
    // Fahrzeit je Abschnitt und Halt
    const halt = klasse === "zug" ? 120 : klasse === "sbahn" ? 40 : 25;
    const dauer = wege.map((w) => Math.max(40, Math.round((w.laenge / kmh) * 3600)));
    const ganzeFahrt = dauer.reduce((s, x) => s + x + halt, 0);
    const jeLinieN = ganz(r, jeLinie);
    linien.push({ nr, klasse, art, linie: linienName, betreiber: BETREIBER[Math.floor(r() * BETREIBER.length)], stopps, wege, dauer, halt, ganzeFahrt, abstand: Math.max(60, Math.round(ganzeFahrt / jeLinieN)) });
    fahrzeuge += jeLinieN;
    nr++;
  }
  return { linien, halte };
}

// Verspätung je Fahrt in Sekunden, ohne Echtzeit null: meist pünktlich, manche später
function verspaetungVon(saat: number) {
  const r = zufall(saat);
  const x = r();
  if (x < 0.1) return null;
  if (x < 0.55) return 0;
  if (x < 0.85) return Math.round(streu(r, [60, 360]));
  return Math.round(streu(r, [420, 1500]));
}

/** Alle Fahrten, die zur Zeit t (Sekunden) unterwegs sind, mit ihren Zeiten. */
function laufende(welt: Welt, t: number) {
  const liste: { linie: Linie; k: number; verspaetung: number | null; zeiten: Haltzeit[] }[] = [];
  for (const l of welt.linien) {
    const kMin = Math.floor((t - l.ganzeFahrt - 1800) / l.abstand) + 1, kMax = Math.floor(t / l.abstand);
    for (let k = kMin; k <= kMax; k++) {
      const start = k * l.abstand + (l.nr % 17) * 7;
      const v = verspaetungVon(l.nr * 100003 + k);
      const plus = v ?? 0;
      // Zeiten je Halt: ab_soll, an_soll; die Verspätung baut sich auf den ersten Abschnitten auf
      const zeiten: Haltzeit[] = [];
      let u = start;
      for (let i = 0; i < l.stopps.length; i++) {
        const d = Math.round(plus * Math.min(1, i / 3));
        const an = i === 0 ? null : u;
        const ab = i === l.stopps.length - 1 ? null : (i === 0 ? u : u + l.halt);
        zeiten.push({ an_soll: an, ab_soll: ab, an: an == null ? null : an + d, ab: ab == null ? null : ab + d });
        if (ab != null) u = ab + l.dauer[i];
      }
      const ende = zeiten.at(-1)!.an!;
      if (zeiten[0].ab! - 60 > t || ende < t) continue;
      liste.push({ linie: l, k, verspaetung: v, zeiten });
    }
  }
  return liste;
}

const lage = (l: Linie, zeiten: Haltzeit[], t: number): Punkt => {
  const s = l.stopps;
  if (t <= zeiten[0].ab!) return [s[0].lon, s[0].lat];
  for (let i = 0; i + 1 < s.length; i++) {
    const ab = zeiten[i].ab!, an = zeiten[i + 1].an!;
    if (t < ab) return [s[i].lon, s[i].lat];
    if (t < an) { const u = (t - ab) / (an - ab); return [s[i].lon + (s[i + 1].lon - s[i].lon) * u, s[i].lat + (s[i + 1].lat - s[i].lat) * u]; }
  }
  return [s.at(-1)!.lon, s.at(-1)!.lat];
};

const tag = (t: number) => new Date(t * 1000).toISOString().slice(0, 10).replaceAll("-", "");
const kachelVon = (lon: number, lat: number, z: number) => {
  const n = 2 ** z, sin = Math.sin((lat * Math.PI) / 180);
  return [Math.floor(((lon + 180) / 360) * n), Math.floor((0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * n)];
};

/** Die Antwort auf GET /karte/fahrzeuge/{z}/{x}/{y} zur Zeit jetzt (Sekunden). klassen: welche als Fahrzeuge kommen. */
export function kachelAntwort(welt: Welt, z: number, x: number, y: number, jetzt: number, klassen: Fahrzeugklasse[]): Omit<Fahrzeugkachel, "kachel"> {
  const stand = Math.floor(jetzt / TAKT_S) * TAKT_S;
  const fahrzeuge: Kartenfahrzeug[] = [], wege: Fahrzeugkachel["wege"] = {}, halte: Fahrzeugkachel["halte"] = {}, zellen = new Map<string, Kartenzelle>();
  for (const f of laufende(welt, stand)) {
    const l = f.linie;
    const [lon, lat] = lage(l, f.zeiten, stand);
    const [kx, ky] = kachelVon(lon, lat, z);
    if (kx !== x || ky !== y) continue;
    if (!klassen.includes(l.klasse)) {
      // als Zahl je Zelle (ein Achtel der Kachel)
      const [zx, zy] = kachelVon(lon, lat, z + 3);
      const k = zx + "/" + zy;
      const zelle = zellen.get(k) ?? { lon: 0, lat: 0, n: 0, klassen: {} };
      zelle.lon += lon; zelle.lat += lat; zelle.n++; zelle.klassen[l.klasse] = (zelle.klassen[l.klasse] ?? 0) + 1;
      zellen.set(k, zelle);
      continue;
    }
    const beine: Fahrzeugbein[] = [];
    for (let i = 0; i + 1 < l.stopps.length; i++) {
      const a = f.zeiten[i], b = f.zeiten[i + 1];
      if (b.an! <= stand) continue;
      if (a.ab! > stand + 2 * TAKT_S && beine.length) break;
      beine.push({ von: l.stopps[i].id, nach: l.stopps[i + 1].id, ab_soll: a.ab_soll!, ab: a.ab!, an_soll: b.an_soll!, an: b.an!, weg: l.wege[i].schluessel });
      wege[l.wege[i].schluessel] = { punkte: l.wege[i].punkte, art: l.klasse === "zug" || l.klasse === "sbahn" ? "gleis" : "strasse", tempo: l.wege[i].tempo };
      halte[l.stopps[i].id] = welt.halte[l.stopps[i].id];
      halte[l.stopps[i + 1].id] = welt.halte[l.stopps[i + 1].id];
    }
    const letzter = l.stopps.length - 1;
    fahrzeuge.push({
      id: `${tag(f.zeiten[0].ab_soll!)}-${l.nr}x${f.k}`, linie: l.linie, ...(l.klasse === "zug" ? { nummer: String(1000 + ((l.nr * 7 + f.k) % 9000)) } : {}),
      art: l.art, klasse: l.klasse, ziel: welt.halte[l.stopps[letzter].id].name, betreiber: l.betreiber, echtzeit: f.verspaetung != null,
      verspaetung: f.verspaetung, lon: +lon.toFixed(6), lat: +lat.toFixed(6), ende: beine.length > 0 && beine.at(-1)!.nach === l.stopps[letzter].id, beine,
    });
  }
  return {
    stand, naechster: stand + TAKT_S, takt_s: TAKT_S, fahrzeuge,
    zellen: [...zellen.values()].map((c) => ({ lon: +(c.lon / c.n).toFixed(5), lat: +(c.lat / c.n).toFixed(5), n: c.n, klassen: c.klassen })),
    halte, wege,
  };
}

/** Die Antwort auf GET /karte/fahrzeug?id= zur Zeit jetzt (Sekunden), null für eine unbekannte id. */
export function fahrzeugAntwort(welt: Welt, id: string, jetzt: number) {
  const stand = Math.floor(jetzt / TAKT_S) * TAKT_S;
  const f = laufende(welt, stand).find((x) => id.endsWith(`-${x.linie.nr}x${x.k}`));
  if (!f) return null;
  const l = f.linie;
  return {
    id, linie: l.linie, nummer: l.klasse === "zug" ? String(1000 + ((l.nr * 7 + f.k) % 9000)) : null, art: l.art, klasse: l.klasse,
    ziel: welt.halte[l.stopps.at(-1)!.id].name, betreiber: l.betreiber, echtzeit: f.verspaetung != null, verspaetung: f.verspaetung,
    halte: l.stopps.map((s, i) => ({ id: s.id, ...welt.halte[s.id], an_soll: f.zeiten[i].an_soll, an: f.zeiten[i].an, ab_soll: f.zeiten[i].ab_soll, ab: f.zeiten[i].ab, status: "planmäßig" })),
    wege: l.wege.map((w) => ({ punkte: w.punkte, art: l.klasse === "zug" || l.klasse === "sbahn" ? "gleis" : "strasse", tempo: w.tempo })),
  };
}

export { TAKT_S };
