// Aus der Antwort von GET /reise/zeiten die Abfahrten, wie die Seite sie zeigt.
// Der Server rechnet je Abfahrtszeit im Raster (alle 15 Minuten) und je Tag, welche Verbindung der Plan nimmt und wie
// lange die Reise in Wirklichkeit dauerte. Die Seite fasst das je Zug zusammen: welcher Zug zuerst fährt (zug_ab, linie),
// steht in jeder Fahrt. Fahrzeiten zählen ab der Abfahrt dieses Zuges, nicht ab der Abfahrtszeit im Raster.
// Nennt eine Fahrt ihre Abschnitte (abschnitte: [{ linie, von, nach, soll_ab, soll_an, ist_ab, ist_an, ausfall }],
// riss: der Halt, an dem ein Anschluss riss), heißt die Zeile nach der Kette der Linien („RB79 → S4“) und
// schritte() sagt je Abschnitt und Umstieg, wie oft er hakte. Ohne Abschnitte bleibt es bei der ersten Linie.

/** Höchstens so viele Minuten später am Ziel als geplant gilt als pünktlich, wie überall auf oepnv.net. */
export const TOLERANZ = 5;

// Dieselbe Linie bis zu so vielen Minuten früher oder später an einem anderen Tag gilt als derselbe Zug (der Plan verschiebt sich)
const NAEHE = 3;

const minuten = (hhmm) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));
const uhr = (m) => `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

function mitte(werte) {
  if (!werte.length) return null;
  const s = [...werte].sort((a, b) => a - b);
  const h = Math.floor(s.length / 2);
  return s.length % 2 ? s[h] : Math.round((s[h - 1] + s[h]) / 2);
}

// Der häufigste Wert, bei Gleichstand der kleinste
function haeufigster(werte) {
  const n = new Map();
  for (const w of werte) n.set(w, (n.get(w) ?? 0) + 1);
  return [...n].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0][0];
}

/**
 * Je Zug eine Zeile, nach Abfahrt sortiert: { schluessel, ab ("06:32"), linie, n (Tage, an denen er laut Plan fuhr),
 * puenktlich (Tage höchstens TOLERANZ Minuten später), anteil (0 bis 1), plan, meist, laengste (Minuten ab Abfahrt;
 * meist und laengste null, wenn er nie ankam), nie (Tage ohne Ankunft), unbekannt (Tage, an denen ein Fahrzeug der
 * Reise ohne Echtzeit fuhr: ob er pünktlich war, weiß niemand; sie zählen weder für n noch für nie), tage (je Tag
 * { tag, ab, plan, ist, mehr, grund, unbekannt }) }. Ein Zug, dessen Tage alle unbekannt sind, fehlt.
 */
export function abfahrten(antwort) {
  const gruppen = [];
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
      g.tage.set(f.tag, { tag: f.tag, ab, warten: ab - raster, plan, ist, mehr: ist == null ? null : ist - plan, unbekannt: !!f.ohne_echtzeit,
        grund: f.gerissen ? f.grund || (f.riss ? `Der Anschluss in ${f.riss} riss.` : "Ein Anschluss riss.") : "",
        abschnitte: f.abschnitte?.length > 1 ? f.abschnitte : null, riss: f.gerissen ? f.riss ?? "" : "" });
    }
  }
  return gruppen.map(({ linie, tage: m }) => {
    const tage = [...m.values()].sort((a, b) => a.tag.localeCompare(b.tag));
    const bekannt = tage.filter((t) => !t.unbekannt);
    const ist = bekannt.filter((t) => t.ist != null).map((t) => t.ist);
    const ab = haeufigster(tage.map((t) => t.ab));
    const puenktlich = bekannt.filter((t) => t.mehr != null && t.mehr <= TOLERANZ).length;
    return {
      schluessel: `${uhr(ab)} ${linie}`,
      minute: ab,
      ab: uhr(ab),
      linie,
      n: bekannt.length,
      puenktlich,
      anteil: bekannt.length ? puenktlich / bekannt.length : 0,
      plan: mitte(tage.map((t) => t.plan)),
      meist: mitte(ist),
      laengste: ist.length ? Math.max(...ist) : null,
      nie: bekannt.length - ist.length,
      unbekannt: tage.length - bekannt.length,
      tage: tage.map(({ tag, ab: abMin, plan, ist: i, mehr, grund, abschnitte, riss, unbekannt }) => ({ tag, ab: uhr(abMin), plan, ist: i, mehr, grund, abschnitte, riss, unbekannt })),
    };
  }).filter((z) => z.n > 0).sort((a, b) => a.minute - b.minute || a.linie.localeCompare(b.linie));
}

/**
 * Die Achse für das Bild: { unten, oben, marken } in Minuten Fahrzeit. Eine einzelne sehr lange Fahrt dehnt sie nicht
 * beliebig: höchstens eine Stunde über die längste übliche Fahrzeit, was darüber liegt, läuft an den Rand.
 */
export function achse(zeilen) {
  const ueblich = zeilen.flatMap((z) => [z.plan, z.meist]).filter((m) => m != null);
  if (!ueblich.length) return { unten: 0, oben: 60, marken: [0, 30, 60] };
  const lang = Math.max(...ueblich, ...zeilen.map((z) => z.laengste ?? 0));
  const kurz = Math.min(...ueblich);
  const oben = Math.min(lang, Math.max(...ueblich) + 60);
  const spanne = Math.max(1, oben - kurz);
  const schritt = spanne <= 40 ? 10 : spanne <= 100 ? 20 : spanne <= 180 ? 30 : 60;
  // Die Achse beginnt und endet auf vollen zehn Minuten nahe an den Daten; beschriftet sind die Vielfachen des Schritts
  const u = Math.max(0, Math.floor((kurz - 3) / 10) * 10);
  const o = Math.ceil((oben + 3) / 10) * 10;
  const marken = [];
  for (let m = Math.ceil(u / schritt) * schritt; m <= o; m += schritt) marken.push(m);
  return { unten: u, oben: o, marken };
}

/** Eine Fahrzeit kurz: „72 min“, ab zwei Stunden „2 h 30“ und „5 h“. */
export function dauer(m) {
  if (m < 120) return `${m} min`;
  const rest = m % 60;
  return `${Math.floor(m / 60)} h${rest ? ` ${String(rest).padStart(2, "0")}` : ""}`;
}

/** Stufe für die Minuten später am Ziel an einem Tag: bis TOLERANZ gut, bis 15 zäh, darüber und ohne Ankunft schlecht. */
export const stufeMehr = (mehr) => (mehr == null ? "schlecht" : mehr <= TOLERANZ ? "gut" : mehr <= 15 ? "zaeh" : "schlecht");

/** Ein Tag kurz: „Mo 14.12.“ */
export function tagKurz(t) {
  const d = new Date(t + "T12:00:00Z");
  return `${d.toLocaleDateString("de-DE", { weekday: "short", timeZone: "UTC" }).replace(".", "")} ${d.getUTCDate()}.${d.getUTCMonth() + 1}.`;
}

/** Wo eine Fahrzeit auf der Achse liegt, in Prozent der Breite; was über den Rand ginge, steht am Rand. */
export const lage = ({ unten, oben }, m) => Math.max(0, Math.min(100, ((m - unten) / (oben - unten)) * 100));

// Minuten zwischen zwei Uhrzeiten „HH:MM“, über Mitternacht weiter
const spanne = (von, bis) => { const d = minuten(bis) - minuten(von); return d < -720 ? d + 1440 : d; };

/**
 * Wo eine Verbindung mit Umstieg hakt, je Schritt: { art: "fahrt", linie, von, nach, n, spaet } für jeden Abschnitt
 * (spaet: Tage, an denen er mehr als TOLERANZ Minuten später ankam oder ausfiel) und { art: "umstieg", bei, plan, n,
 * riss } für jeden Umstieg (plan: Minuten zum Umsteigen laut Plan, riss: Tage, an denen der Anschluss dort riss).
 * Leer, wenn die Tage keine Abschnitte nennen oder die Verbindung ohne Umstieg fährt.
 */
export function schritte(zeile) {
  const tage = (zeile?.tage ?? []).filter((t) => t.abschnitte?.length > 1);
  if (!tage.length) return [];
  const muster = tage[0].abschnitte;
  const aus = [];
  muster.forEach((a, i) => {
    const hier = tage.map((t) => t.abschnitte[i]).filter(Boolean);
    const spaet = hier.filter((x) => x.ausfall || (x.ist_an && x.soll_an && spanne(x.soll_an, x.ist_an) > TOLERANZ)).length;
    aus.push({ art: "fahrt", linie: a.linie, von: a.von, nach: a.nach, n: hier.length, spaet });
    if (i < muster.length - 1) {
      const plaene = tage.map((t) => t.abschnitte[i + 1] && t.abschnitte[i] ? spanne(t.abschnitte[i].soll_an, t.abschnitte[i + 1].soll_ab) : null).filter((m) => m != null);
      aus.push({ art: "umstieg", bei: a.nach, plan: mitte(plaene), n: tage.length, riss: tage.filter((t) => t.riss === a.nach).length });
    }
  });
  return aus;
}

