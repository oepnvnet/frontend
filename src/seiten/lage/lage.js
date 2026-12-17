// Lage: wie es zu einem Zeitpunkt im Netz aussah (GET /karte/lage) und warum es an dem Tag hakte (POST /muster/ursachen).

import { prozent } from "@oepnvnet/style";
import { gross, tag, zahl } from "../../lib/zeit.js";

/** Ohne Zeit in der Adresse: heute jetzt, an anderen Tagen 8 Uhr. Schritte von 5 Minuten. */
export const VORGABE_STUNDE = 8;

const zwei = (n) => String(n).padStart(2, "0");
const ZEIT = /^([01]\d|2[0-3]):([0-5]\d)$/;

/** Die Minute des Tages aus „08:30“; ohne gültige Zeit die Vorgabe (heute: jetzt auf 5 Minuten abgerundet). */
export function minuteAus(zeit, t, jetzt = new Date()) {
  const m = ZEIT.exec(zeit ?? "");
  if (m) return Number(m[1]) * 60 + Math.floor(Number(m[2]) / 5) * 5;
  if (t !== tag(0, jetzt)) return VORGABE_STUNDE * 60;
  const [h, min] = new Intl.DateTimeFormat("de-DE", { timeZone: "Europe/Berlin", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
    .format(jetzt).split(":").map(Number);
  return h * 60 + Math.floor(min / 5) * 5;
}

/** „08:30“ aus der Minute des Tages. */
export const uhrzeit = (minute) => `${zwei(Math.floor(minute / 60))}:${zwei(minute % 60)}`;

/** Der Zeitpunkt für den Server in Ortszeit mit Versatz, etwa 2026-12-16T08:30:00+01:00. */
export function zeitpunkt(t, minute) {
  // Versatz von Europe/Berlin an diesem Tag zu dieser Zeit: Mittag genügt nicht an den Tagen der Umstellung
  const probe = new Date(`${t}T${uhrzeit(minute)}:00Z`);
  const ort = new Date(probe.toLocaleString("en-US", { timeZone: "Europe/Berlin" }));
  const utc = new Date(probe.toLocaleString("en-US", { timeZone: "UTC" }));
  const v = Math.round((ort - utc) / 60000);
  return `${t}T${uhrzeit(minute)}:00${v >= 0 ? "+" : "-"}${zwei(Math.floor(Math.abs(v) / 60))}:${zwei(Math.abs(v) % 60)}`;
}

/** Die Adresse von /karte/lage für ganz Deutschland: Züge und S-Bahnen, wie die Übersicht der früheren Lage. */
export const lageAdresse = (t, minute, wissen) =>
  "/karte/lage?" + new URLSearchParams({ zeit: zeitpunkt(t, minute), wissen, verkehr: "zug,sbahn", zoom: "5" });

/**
 * Was die Halte zum Zeitpunkt sagen: { ankuenfte, ausfaelle, mittel, halte }. mittel: Verspätung im Mittel über die
 * Ankünfte mit Echtzeit; null ohne Echtzeit. Der Server nennt die Summe in `summe` (seit 0.3.24, ohne Rahmen nur sie);
 * ältere Server schicken nur die Halte, dann zählt die Seite sie zusammen, gewogen mit den Ankünften.
 */
export function zusammen(antwort) {
  const s = antwort?.summe;
  if (s && typeof s === "object") {
    return { ankuenfte: s.ankuenfte ?? 0, ausfaelle: s.ausfaelle ?? 0, mittel: s.mittel_min ?? null, halte: s.halte ?? antwort.halte_gesamt ?? 0 };
  }
  let ankuenfte = 0, ausfaelle = 0, summe = 0, gewicht = 0;
  for (const f of antwort?.halte?.features ?? []) {
    const p = f.properties ?? {};
    ankuenfte += p.n ?? 0;
    ausfaelle += p.a ?? 0;
    if (p.e > 0 && p.m != null && p.n > 0) { summe += p.m * p.n; gewicht += p.n; }
  }
  return { ankuenfte, ausfaelle, mittel: gewicht ? summe / gewicht : null, halte: antwort?.halte_gesamt ?? 0 };
}

/** Das Zeitfenster um eine Minute: fensterMin (aus /karte/konfig) insgesamt, halb davor, halb danach. */
export function fensterText(minute, fensterMin) {
  const halb = Math.round(fensterMin / 2);
  const kurz = (m) => { const t = ((m % 1440) + 1440) % 1440; return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`; };
  return `Zwischen ${kurz(minute - halb)} und ${kurz(minute + halb)} Uhr`;
}

/** Der Satz zum Zeitpunkt in Stücken [Text, fett]; null ohne Ankünfte. fensterMin: wie breit /karte/lage zählt. */
export function lageSatz(z, minute, fensterMin = 30) {
  if (!z.ankuenfte) return null;
  const teile = [[`${fensterText(minute, fensterMin)} gab es `], [gross(z.ankuenfte), true], [" Ankünfte von Zügen und S-Bahnen"]];
  if (z.mittel != null) teile.push([", im Mittel "], [`${zahl(Math.max(0, z.mittel), 1)} Minuten`, true], [" verspätet"]);
  teile.push(["."]);
  if (z.ausfaelle) teile.push([" "], [gross(z.ausfaelle), true], [z.ausfaelle === 1 ? " Halt fiel aus." : " Halte fielen aus."]);
  return teile;
}

/** Der Satz zu den Ursachen des Tages: der häufigste Grund und sein Anteil. tagImSatz: „Gestern“, „Am 3. Dezember“. */
export function ursachenSatz(u, tagImSatz) {
  const g = [...(u?.gruppen ?? [])].sort((a, b) => b.anteil - a.anteil);
  if (!g.length || !u.nennungen) return "";
  const zweiter = g[1] ? ` Danach: ${g[1].name.charAt(0).toLowerCase() + g[1].name.slice(1)} (${prozent(g[1].anteil, 0)}).` : "";
  return `${tagImSatz} ${g[0].satz} (${prozent(g[0].anteil, 0)} der Begründungen der DB).${zweiter}`;
}
