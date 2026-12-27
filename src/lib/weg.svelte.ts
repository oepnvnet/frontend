// Die Adresse: welche Seite, was gewählt ist. Jede Seite liest und schreibt sie nur über dieses Modul.
//
//   /                 Überblick              ?tag=
//   /ort/Kassel       ein Ort                ?tag= &stunde= &tafel= (an: Ankunft) &halt= &verkehr= (strasse, alle)
//   /verbindung       Reise                  ?von= &nach= &tage= &ab= &bis= &fahrt= (eine Abfahrt nachfahren: 2026-12-16T08:05)
//   /zahlen           Zahlen                 ?tag=
//   /zusammenhaenge   Regen, Heimspiele, Ferien und Pünktlichkeit   ?spiel= &regen= (Verkehrsmittel je Thema)
//   /karte            Karte mit allem, was gerade fährt  ?mitte= (Breite,Länge) &zoom= &verkehr= &fahrzeug= &halt= &linie= &bei= &ebenen=
//   /zug/S19 32005    ein Zug: Linie und Nummer der Fahrt, wie der Server sie nennt (Dimension zugnummer)
//   /linie/RE5 · National Express   eine Linie, wie der Server sie nennt (Dimension linie)
//   /aufzuege         Aufzüge und Rolltreppen in ganz Deutschland, gerade jetzt
//   /lage             Lage zu einer Zeit     ?tag= &zeit= &verkehr= (stadtbahn, bus) &wissen=
//   /erkunden         Erkunden               ?von= &bis= &kennzahl= &toleranz= &liste= &<dimension>= &nicht_<dimension>=
//   /abfrage          Abfrage                wie Erkunden, dazu &je=
//   /api              Daten für eigene Programme
//
// Werte stehen als lesbare Wörter hinter dem Fragezeichen. Vorgaben fallen heraus, damit die schlichte Seite eine
// schlichte Adresse hat: ohne `tag` gilt „Heute“ (die letzten 24 Stunden). Mehrere Werte einer Bedingung stehen als
// wiederholter Parameter (`gattung=ICE&gattung=IC`), Listen von Schlüsseln mit Komma (`je=linie,stunde`). Die
// Reihenfolge der Parameter ist fest, damit dieselbe Ansicht immer dieselbe Adresse hat.

import { tag as tagVon } from "./zeit.ts";

export type Seite = "ueberblick" | "ort" | "zug" | "linie" | "aufzuege" | "verbindung" | "zahlen" | "zusammenhaenge" | "karte" | "lage" | "erkunden" | "abfrage" | "api";

/** Was hinter dem Fragezeichen steht; ein wiederholter Parameter ist eine Liste. */
export type Frage = Partial<Record<string, string | string[]>>;

/** Werte für pfad() und setze(). Leere fallen heraus. */
export type Angaben = Record<string, string | number | readonly string[] | null | undefined>;

/** Eine gelesene Adresse; seite "fehlt", wenn es unter ihr nichts gibt. */
export interface Weg { seite: Seite | "fehlt"; teile: string[]; frage: Frage }

const SEITEN: Record<string, Seite> = {
  "": "ueberblick", ort: "ort", zug: "zug", linie: "linie", aufzuege: "aufzuege", verbindung: "verbindung", zahlen: "zahlen", zusammenhaenge: "zusammenhaenge", karte: "karte", lage: "lage", erkunden: "erkunden", abfrage: "abfrage", api: "api",
};

/** Werte, die eine Seite annimmt, wenn sie fehlen. Sie stehen nie in der Adresse. */
export const VORGABEN: Partial<Record<Weg["seite"], Record<string, string>>> = {
  ort: { tafel: "ab", verkehr: "zuege" },
  verbindung: { tage: "werktag", ab: "6", bis: "9" },
  lage: { verkehr: "zug,sbahn", wissen: "ist" },
  erkunden: { kennzahl: "puenktlichkeit", toleranz: "5", liste: "gattung" },
  abfrage: { kennzahl: "puenktlichkeit", toleranz: "5" },
};

// Feste Reihenfolge; Bedingungen (Dimensionen) folgen danach nach dem Alphabet, ihre Ausschlüsse zuletzt
const ORDNUNG = ["von", "nach", "tag", "bis", "ab", "zeit", "tage", "stunde", "tafel", "halt", "mitte", "zoom", "kennzahl", "toleranz", "je", "liste", "verkehr", "wissen", "fahrt", "fahrzeug", "bei", "ebenen"];
const rang = (k: string): [number, number, string] => {
  const i = ORDNUNG.indexOf(k);
  return i >= 0 ? [0, i, k] : [k.startsWith("nicht_") ? 2 : 1, 0, k];
};
const vergleiche = (a: string, b: string) => {
  const [x, y] = [rang(a), rang(b)];
  return x[0] - y[0] || x[1] - y[1] || x[2].localeCompare(y[2]);
};

const entschluesselt = (t: string) => { try { return decodeURIComponent(t); } catch { return t; } };

/** Liest eine Adresse: { seite, teile, frage }. Ein wiederholter Parameter wird eine Liste. */
export function lies(adresse: string): Weg {
  const u = new URL(adresse, "http://x");
  const teile = u.pathname.split("/").filter(Boolean).map(entschluesselt);
  const seite = SEITEN[teile[0] ?? ""];
  const mitName = seite === "ort" || seite === "zug" || seite === "linie";
  if (!seite || (mitName ? teile.length !== 2 : teile.length > 1)) return { seite: "fehlt", teile: [], frage: {} };
  const frage: Frage = {};
  for (const k of new Set(u.searchParams.keys())) {
    const werte = u.searchParams.getAll(k).filter((w) => w !== "");
    if (werte.length) frage[k] = werte.length === 1 ? werte[0] : werte;
  }
  return { seite, teile: teile.slice(1), frage };
}

const leer = (w: Angaben[string]) => w == null || w === "" || (Array.isArray(w) && !w.length);

/**
 * Baut eine Adresse: pfad("ort", "Köln Hbf", { tag: "2026-12-16" }) → "/ort/K%C3%B6ln%20Hbf?tag=2026-12-16".
 * Leere Werte und Vorgaben der Seite fallen heraus, Listen werden wiederholte Parameter, die Reihenfolge ist fest.
 */
export function pfad(seite: Weg["seite"], ...rest: (string | Angaben)[]): string {
  const frage = typeof rest.at(-1) === "object" && rest.at(-1) !== null ? rest.pop() as Angaben : {};
  const kopf = Object.keys(SEITEN).find((k) => SEITEN[k] === seite) ?? "";
  const weg = "/" + [kopf, ...(rest as string[])].filter((t) => t !== "").map(encodeURIComponent).join("/");
  const vorgabe = VORGABEN[seite] ?? {};
  const q = new URLSearchParams();
  for (const k of Object.keys(frage).sort(vergleiche)) {
    const w = frage[k];
    if (leer(w) || String(w) === vorgabe[k]) continue;
    for (const x of Array.isArray(w) ? w : [w]) if (!leer(x)) q.append(k, String(x));
  }
  return q.size ? `${weg}?${q}` : weg;
}

/** Ein Wert der Frage als Liste, gleich ob er einmal oder mehrmals in der Adresse steht. */
export const liste = (w: string | string[] | null | undefined): string[] => (leer(w) ? [] : Array.isArray(w) ? w : [w!]);

/** Ein Wert der Frage als Text: der erste, wenn der Parameter mehrmals in der Adresse steht. */
export const einer = (w: Frage[string]): string | undefined => (Array.isArray(w) ? w[0] : w);

const ort = typeof location === "undefined" ? "/" : location.pathname + location.search;

/** Der aktuelle Stand: { seite, teile, frage }. In Bausteinen lesbar, ändert sich mit `geh`. */
export const weg = $state(lies(ort));

/**
 * Wechselt die Seite ohne Neuladen. Ein bewusster Schritt (ein Klick, eine Wahl) legt einen Eintrag im Verlauf an;
 * `ersetzen` überschreibt den aktuellen, solange jemand tippt oder zieht.
 */
export function geh(adresse: string, { ersetzen = false } = {}) {
  const neu = lies(adresse);
  const andereSeite = neu.seite !== weg.seite || neu.teile.join("/") !== weg.teile.join("/");
  history[ersetzen ? "replaceState" : "pushState"](null, "", adresse);
  Object.assign(weg, neu);
  if (andereSeite && !ersetzen) scrollTo(0, 0);
}

/**
 * Setzt einzelne Werte hinter dem Fragezeichen und lässt die Seite stehen. Leere Werte und Vorgaben fallen heraus.
 * Ein bewusster Schritt legt einen Eintrag im Verlauf an; beim Tippen und Ziehen `{ ersetzen: true }`.
 */
export function setze(werte: Angaben, { ersetzen = false } = {}) {
  const neu = pfad(weg.seite, ...weg.teile, { ...weg.frage, ...werte });
  if (neu === location.pathname + location.search) return;
  geh(neu, { ersetzen });
}

/** Die volle, saubere Adresse der aktuellen Ansicht, zum Teilen. */
export const adresseZumTeilen = () => location.origin + pfad(weg.seite, ...weg.teile, weg.frage);

// ---------- Verweise der früheren Oberfläche ----------
// Sie hielt die Ansicht als JSON im Anker: #{"s":"ueberblick","v":"2026-12-16","b":"2026-12-16","f":[],"t":5,
// "k":"puenktlichkeit","m":{}}. s ist die Sicht, v und b der Zeitraum, f die Bedingungen ({ dimension, operator,
// werte }), t die Toleranz, k die Kennzahl, m was die Sichten sich merkten (m.frage.dimensionen in der Abfrage,
// m.reise die Reise, m.zeit der Zeitpunkt der Lage). Noch ältere Verweise trugen eine Frage der Abfrage
// ({ kennzahl, dimensionen, … }) oder der Seite Erkunden ({ r, p, v, b, t, f, k }).

const TAG = /^\d{4}-\d{2}-\d{2}$/;
const SCHLUESSEL = /^[a-z][a-z0-9_]*$/;
const istTag = (v: unknown): v is string => typeof v === "string" && TAG.test(v);
const text = (v: unknown) => (typeof v === "string" || (typeof v === "number" && Number.isFinite(v)) ? String(v) : "");

/** Die Bedingungen eines alten Verweises als Parameter: { gattung: ["ICE"], nicht_bundesland: ["Bayern"] }. */
function bedingungen(f: unknown) {
  const aus: Record<string, string[]> = {};
  for (const b of Array.isArray(f) ? f : []) {
    if (!b || !SCHLUESSEL.test(b.dimension ?? "") || !["ist", "ist_nicht"].includes(b.operator) || !Array.isArray(b.werte)) continue;
    const k = (b.operator === "ist_nicht" ? "nicht_" : "") + b.dimension;
    aus[k] = [...(aus[k] ?? []), ...b.werte.map(text).filter(Boolean)];
  }
  return aus;
}

/** Was die Sichten der früheren Oberfläche sich merkten. */
interface Merkzettel { zeit?: unknown; frage?: { dimensionen?: string[] }; reise?: Record<string, unknown> }
/** Der Anker, wie er dasteht: nichts darin ist geprüft. */
interface AlterAnker {
  s?: string; v?: unknown; b?: unknown; f?: unknown; t?: unknown; k?: unknown; m?: Merkzettel; r?: unknown; p?: string[];
  kennzahl?: unknown; dimensionen?: string[]; von?: unknown; bis?: unknown; toleranz_min?: unknown; filter?: unknown;
}

/**
 * Übersetzt den Anker eines alten Verweises in die neue Adresse; null, wenn der Anker keiner ist.
 * Ein unlesbarer alter Anker führt auf "/". `suche`: was in der alten Adresse hinter dem Fragezeichen stand.
 */
export function ausAltemAnker(anker: string | null | undefined, suche = "", jetzt = new Date()): string | null {
  const roh = entschluesselt(String(anker ?? "").replace(/^#/, ""));
  if (!roh.startsWith("{")) return null;
  let z: AlterAnker;
  try { z = JSON.parse(roh); } catch { return "/"; }
  if (!z || typeof z !== "object" || Array.isArray(z)) return "/";

  const q = new URLSearchParams(suche);
  const tagOder = (v: unknown) => (istTag(v) && v !== tagVon(0, jetzt) ? v : "");
  const zahl = (v: unknown) => (Number.isInteger(v) && (v as number) >= 0 ? String(v) : "");
  const schluessel = (v: unknown) => (typeof v === "string" && SCHLUESSEL.test(v) ? v : "");
  const zeitraum = (v: unknown, b: unknown): Angaben => {
    const von = istTag(v) ? v : "", bis = istTag(b) ? b : von;
    return von === bis && von === tagVon(0, jetzt) ? {} : { von, bis };
  };

  // Abfrage, wie sie vor der gemeinsamen Auswahl verlinkt wurde
  if ("kennzahl" in z && "dimensionen" in z) {
    return pfad("abfrage", { ...zeitraum(z.von, z.bis), kennzahl: schluessel(z.kennzahl), toleranz: zahl(z.toleranz_min),
      je: (Array.isArray(z.dimensionen) ? z.dimensionen : []).filter((d) => SCHLUESSEL.test(d)).join(","), ...bedingungen(z.filter) });
  }
  const sicht = "r" in z || "p" in z ? (z.r === "pivot" ? "abfrage" : "erkunden") : (z.s ?? q.get("sicht") ?? "ueberblick");
  const m: Merkzettel = z.m && typeof z.m === "object" && !Array.isArray(z.m) ? z.m : {};
  const f = bedingungen(z.f);

  if (sicht === "erkunden" || sicht === "abfrage") {
    const je = sicht === "abfrage" ? [...(m.frage?.dimensionen ?? []), ...(Array.isArray(z.p) ? z.p : [])].filter((d) => SCHLUESSEL.test(d)) : [];
    return pfad(sicht, { ...zeitraum(z.v, z.b), kennzahl: schluessel(z.k), toleranz: zahl(z.t), je: [...new Set(je)].join(","), ...f });
  }
  if (sicht === "lage") {
    const zeit = typeof m.zeit === "string" ? m.zeit : q.get("zeit") ?? "";
    const t = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/.exec(zeit);
    return pfad("lage", { tag: t ? tagOder(t[1]) : tagOder(z.v), zeit: t ? t[2] : "" });
  }
  if (sicht === "reise") {
    const r: Record<string, unknown> = m.reise && typeof m.reise === "object" ? m.reise : {};
    return pfad("verbindung", { von: text(r.von), nach: text(r.nach), tage: schluessel(r.tage), ab: zahl(r.von_h), bis: zahl(r.bis_h) });
  }
  if (sicht === "zahlen") return pfad("zahlen", { tag: tagOder(z.v) });
  // Überblick: mit genau einem Bahnhof oder einer Stadt zur Seite des Orts, mit anderen Bedingungen nach Erkunden
  const namen = Object.keys(f);
  if (namen.length === 1 && ["bahnhof", "gemeinde"].includes(namen[0]) && f[namen[0]].length === 1) {
    return pfad("ort", f[namen[0]][0], { tag: tagOder(z.v) });
  }
  if (namen.length) return pfad("erkunden", { ...zeitraum(z.v, z.b), toleranz: zahl(z.t), kennzahl: schluessel(z.k), ...f });
  return pfad("ueberblick", { tag: z.v === z.b || !istTag(z.b) ? tagOder(z.v) : "" });
}

/**
 * Einmal beim Start: übersetzt einen alten Verweis, dann Zurück und Vor des Browsers und Klicks auf Verweise
 * innerhalb der Seite.
 */
export function starte() {
  const sicht = new URLSearchParams(location.search).has("sicht");
  const alt = ausAltemAnker(location.hash, location.search) ?? (sicht ? ausAltemAnker("{}", location.search) : null);
  if (alt) {
    history.replaceState(null, "", alt);
    Object.assign(weg, lies(alt));
  }
  addEventListener("popstate", () => Object.assign(weg, lies(location.pathname + location.search)));
  addEventListener("click", (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = (e.target as Element).closest?.("a[href]");
    // Auch Verweise in Grafiken (SVG): deren href und target sind keine einfachen Texte, darum über die Attribute
    if (!a || a.getAttribute("target") || a.hasAttribute("download")) return;
    const ziel = new URL(a.getAttribute("href")!, location.href);
    if (ziel.origin !== location.origin) return;
    if (lies(ziel.pathname).seite === "fehlt") return; // führt aus der Anwendung heraus, etwa /teilen/…
    e.preventDefault();
    geh(ziel.pathname + ziel.search);
  });
}
