// Die Seite /api aus der Beschreibung, die der Server selbst liefert (/api/v1/openapi.json): Fragen, Angaben, Beispiele mit
// echten Antworten und Grenzen. So kann die Seite nie etwas anderes sagen als die API.

import type { ApiDaten, ApiQuelle, OpenAPI } from "../../lib/antworten.ts";

/** Eine Angabe einer Frage: name, was sie bedeutet, was gilt, wenn sie fehlt. */
export interface Angabe { name: string; text: string; pflicht: boolean; werte: string[]; vorgabe: string }
/** Eine Frage an die API mit einem Aufruf, der funktioniert, und seiner Antwort. */
export interface Frage { name: string; frage: string; text: string; adresse: string; angaben: Angabe[]; antwort: string; gekuerzt: boolean }

// Blättern erklärt der Text einmal für alle Fragen
const BLAETTERN = ["anzahl", "ab_eintrag"];

const kurz = (w: unknown): unknown => (w !== null && typeof w === "object" && !Array.isArray(w) && Object.values(w).every((x) => x === null || typeof x !== "object"));

/** JSON zum Lesen: eine Zeile je Eintrag einer Liste, solange sie flach ist, sonst eingerückt. */
export function lesbar(wert: unknown, tiefe = 0): string {
  const rand = "  ".repeat(tiefe + 1), ende = "  ".repeat(tiefe);
  if (wert === null || typeof wert !== "object") return JSON.stringify(wert);
  if (Array.isArray(wert)) {
    if (!wert.length) return "[]";
    if (wert.every((x) => x === null || typeof x !== "object")) return `[${wert.map((x) => JSON.stringify(x)).join(", ")}]`;
    return `[\n${wert.map((x) => rand + lesbar(x, tiefe + 1)).join(",\n")}\n${ende}]`;
  }
  const felder = Object.entries(wert);
  if (!felder.length) return "{}";
  if (tiefe > 1 && kurz(wert)) return `{ ${felder.map(([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(", ")} }`;
  return `{\n${felder.map(([k, v]) => `${rand}${JSON.stringify(k)}: ${lesbar(v, tiefe + 1)}`).join(",\n")}\n${ende}}`;
}

/** Die Fragen in der Reihenfolge des Servers; herkunft ist die Adresse der Seite (https://oepnv.net). */
export function fragen(d: OpenAPI, herkunft: string): Frage[] {
  return Object.entries(d.paths)
    .map(([pfad, { get }]) => ({ pfad, ...get }))
    .sort((a, b) => a["x-reihenfolge"] - b["x-reihenfolge"])
    .map((o) => {
      const antwort = o.responses["200"].content["application/json"].example;
      return {
        name: o.operationId, frage: o.summary, text: o.description, adresse: herkunft + o["x-beispiel"], antwort: lesbar(antwort),
        // der Server kürzt lange Listen auf drei Einträge; fragt das Beispiel selbst nach dreien, ist nichts gekürzt
        gekuerzt: !o["x-beispiel"].includes("anzahl=3") && Object.values(antwort ?? {}).some((w) => Array.isArray(w) && w.length === 3 && typeof w[0] === "object"),
        angaben: o.parameters.filter((p) => !BLAETTERN.includes(p.name))
          .map((p) => ({ name: p.name, text: p.description, pflicht: p.required, werte: p.schema.enum ?? [], vorgabe: String(p.schema.default ?? "") })),
      };
    });
}

/** Die Adresse zum Lesen und Kopieren: Umlaute und Doppelpunkte im Klartext, Leerzeichen als +, damit sie am Stück bleibt. */
export const lesbareAdresse = (a: string) => { try { return decodeURI(a).replaceAll(" ", "+").replaceAll("%3A", ":"); } catch { return a; } };

/** Nennung und Quellen aus der Beschreibung, wenn /api/v1/daten gerade nicht antwortet. */
export const datenBeispiel = (d: OpenAPI) => d.paths["/api/v1/daten"]?.get.responses["200"].content["application/json"].example as ApiDaten | undefined;

/** Quellen mit gleicher Lizenz und gleichem Namen stehen in einer Zeile: „DELFI: Fahrplan (CC BY), Echtzeit (CC BY-SA)“. */
export function quellen(liste: ApiQuelle[]) {
  const je = new Map<string, { name: string; url: string; teile: { inhalt: string; lizenz: string; href?: string }[] }>();
  for (const q of liste) {
    if (!je.has(q.name)) je.set(q.name, { name: q.name, url: q.url, teile: [] });
    je.get(q.name)!.teile.push({ inhalt: q.inhalt, lizenz: q.lizenz, href: q.lizenz_url });
  }
  return [...je.values()];
}
