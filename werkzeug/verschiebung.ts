// Misst, wie weit sich die Seite verschiebt, während jemand zwischen allen Seiten wechselt und jede Wahl anklickt.
// Gezählt wird jede Verschiebung (Layout Shift), auch die direkt nach einem Klick, die der Browser sonst verzeiht:
// Nichts soll springen, wenn eine Seite wechselt, ein Knopf gedrückt wird oder Daten ankommen. Nur Marken in Grafiken
// (Säulen, die mit neuen Daten wachsen) und Wörter, die in einem neuen Satz anders umbrechen, während der Absatz stehen
// bleibt, zählen nicht.
//
//   npm run dev                                   (oder npm run build && npx vite preview)
//   node werkzeug/verschiebung.ts http://localhost:5173
//   node werkzeug/verschiebung.ts http://localhost:5173 --langsam=1 --breite=360
//
// --langsam=<Lauf>: jede Antwort des Servers kommt 0,4 bis 3,4 Sekunden später, je Adresse und Lauf verschieden, aber in
// jedem Lauf mit derselben Nummer gleich. So kommen die Teile einer Seite in wechselnder Reihenfolge an. --breite: Fenster.
// --nur=<Text>: nur die Gänge mit einem Schritt, dessen Name den Text enthält.
//
// Ein Schritt mit mehr als GRENZE Verschiebung lässt die Prüfung scheitern; die Ausgabe nennt die Elemente.

import { createHash } from "node:crypto";
import { chromium, type Page, type Request } from "playwright";
import { inBahnen } from "./bahnen.ts";

/** Eine Verschiebung, wie der Browser sie meldet (Layout Instability API). */
interface Quelle { node: Node | null; previousRect: DOMRectReadOnly; currentRect: DOMRectReadOnly }
type Verschiebung = PerformanceEntry & { value: number; sources?: Quelle[] };
type Messfenster = Window & { __verschiebungen?: { wert: number; wer: string[] }[]; __absaetze?: Map<Element, number> };

const GRENZE = 0.02;
const option = (name: string) => process.argv.find((a) => a.startsWith(`--${name}=`))?.split("=")[1];
const LANGSAM = option("langsam"), BREITE = Number(option("breite") ?? 1280);
const BASIS = (process.argv.slice(2).find((a) => !a.startsWith("--")) ?? "http://localhost:5173").replace(/\/$/, "");

// Gestern: ein abgeschlossener Tag, dessen Daten der Server schnell liefert
const gestern = new Date(Date.now() - 86400000).toLocaleDateString("sv-SE", { timeZone: "Europe/Berlin" });

/** Die Schritte: eine Adresse aufrufen oder etwas anklicken. Klicks gehen auf sichtbare Namen, wie ein Mensch sie sieht. */
interface Schritt { name: string; adresse?: string; klick?: { rolle: "radio" | "button" | "link"; name: string; kopf?: boolean; ueberall?: boolean }; taste?: string }
const SCHRITTE: Schritt[] = [
  { name: "Überblick laden", adresse: "/" },
  { name: "Gestern wählen", klick: { rolle: "radio", name: "Gestern" } },
  { name: "Kalender öffnen", klick: { rolle: "button", name: "Kalender öffnen" } },
  { name: "Kalender schließen", taste: "Escape" },
  { name: "Heute wählen", klick: { rolle: "radio", name: "Heute" } },
  { name: "zur Reise", klick: { rolle: "link", name: "Reise", kopf: true } },
  { name: "zu den Zahlen", klick: { rolle: "link", name: "Zahlen", kopf: true } },
  { name: "Zahlen: Gestern", klick: { rolle: "radio", name: "Gestern" } },
  { name: "zu Erkunden", adresse: "/erkunden" },
  { name: "Erkunden: Filter öffnen", klick: { rolle: "button", name: "Filter" } },
  { name: "Erkunden: Filter schließen", klick: { rolle: "button", name: "Fertig", ueberall: true } },
  { name: "Erkunden mit zwei Bedingungen", adresse: `/erkunden?von=${gestern}&bis=${gestern}&bahnhof=K%C3%B6ln+Hbf&nicht_bereich=Fernverkehr` },
  { name: "zur eigenen Frage", klick: { rolle: "link", name: "Eigene Frage" } },
  { name: "zur Lage", klick: { rolle: "link", name: "Lage" } },
  { name: "Lage: angezeigt", klick: { rolle: "radio", name: "Angezeigt" } },
  { name: "zum Überblick", klick: { rolle: "link", name: "Überblick", kopf: true } },
  { name: "Zusammenhänge laden", adresse: "/zusammenhaenge" },
  { name: "API laden", adresse: "/api" },
  { name: "Ort laden", adresse: `/ort/K%C3%B6ln?tag=${gestern}` },
  { name: "Ort: Ankunft", klick: { rolle: "radio", name: "Ankunft" } },
  { name: "Ort: Bus und Tram", klick: { rolle: "radio", name: "Bus und Tram" } },
  { name: "Ort: Heute", klick: { rolle: "radio", name: "Heute" } },
  { name: "Zug laden", adresse: "/zug/ICE%2042%20618" },
  { name: "Linie laden", adresse: "/linie/RE5%20%C2%B7%20National%20Express" },
  { name: "Aufzüge laden", adresse: "/aufzuege" },
  { name: "Karte laden", adresse: "/karte" },
  { name: "Karte: mehr zeigen", klick: { rolle: "button", name: "Mehr zeigen", ueberall: true } },
  { name: "Karte: Tafel schließen", klick: { rolle: "button", name: "Schließen", ueberall: true } },
];

// Jede Adresse, die geladen wird, beginnt einen Gang; die Gänge laufen nebeneinander, die Schritte darin nacheinander
const gaenge: Schritt[][] = [];
for (const s of SCHRITTE) if (s.adresse) gaenge.push([s]); else gaenge.at(-1)!.push(s);

const nur = option("nur");
if (nur) gaenge.splice(0, Infinity, ...gaenge.filter((g) => g.some((s) => s.name.includes(nur))));

const browser = await chromium.launch();
const beobachte = (seite: Page) => seite.addInitScript(() => {
  (window as Messfenster).__verschiebungen = [];
  new PerformanceObserver((liste) => {
    for (const e of liste.getEntries() as Verschiebung[]) {
      // Säulen und Linien einer Grafik ändern ihre Höhe mit den Daten; das ist kein Springen der Seite.
      // Ein Eintrag zählt nicht, wenn alle bewegten Knoten Marken einer Grafik sind.
      // Quellen, deren Kasten gleich blieb (nur ihr Text wechselte), sind dabei neutral.
      const element = (n: Node | null) => (n?.nodeType === 3 ? n.parentElement : n as Element | null);
      const grafik = (n: Node | null) => element(n)?.closest?.("svg, .saeulen, [role='img']");
      const gleich = (x: Quelle) => (["x", "y", "width", "height"] as const).every((k) => Math.abs(x.previousRect[k] - x.currentRect[k]) < 0.5);
      // Ein Wort in einem Absatz, der noch dort beginnt, wo er vor dem Schritt begann
      const imSatz = (n: Node | null) => {
        const absatz = element(n)?.closest?.("h1, h2, p"), vorher = absatz && (window as Messfenster).__absaetze?.get(absatz);
        return !!absatz && absatz !== n && vorher != null && Math.abs(vorher - absatz.getBoundingClientRect().top - scrollY) < 0.5;
      };
      const zaehltNicht = (x: Quelle) => !!grafik(x.node) || imSatz(x.node);
      const q = e.sources ?? [];
      if (q.some(zaehltNicht) && q.every((x) => gleich(x) || zaehltNicht(x))) continue;
      const wer = (e.sources ?? []).map((q) => {
        const n = q.node as Element | null;
        if (!n || !n.tagName) return "?";
        const [vorher, nachher] = [q.previousRect, q.currentRect].map((r) => (r.width * r.height ? `${Math.round(r.top)}+${Math.round(r.height)}` : "weg"));
        return `${vorher} → ${nachher}  ` + n.tagName.toLowerCase() + (n.className && typeof n.className === "string" ? "." + n.className.trim().split(/\s+/).filter((k: string) => !k.startsWith("s-")).join(".") : "");
      });
      (window as Messfenster).__verschiebungen!.push({ wert: e.value, wer });
    }
  }).observe({ type: "layout-shift", buffered: true });
});

/** Hält jede Antwort des Servers auf; Bild, Schrift und Programm der Seite kommen sofort. */
async function verzoegere(seite: Page) {
  await seite.route((u) => /^\/(start|erkunden|muster|karte|orte|reise|editor|zug|linie)\b/.test(u.pathname), async (r) => {
    const q = r.request();
    if (q.resourceType() !== "fetch" && q.resourceType() !== "xhr") return r.fallback();
    const zufall = createHash("sha1").update(LANGSAM + new URL(q.url()).pathname + new URL(q.url()).search + (q.postData() ?? "")).digest().readUInt16BE(0) / 65535;
    await new Promise((ok) => setTimeout(ok, 400 + zufall * 3000));
    await r.fallback().catch(() => {}); // die Seite kann schon weiter sein
  });
}

/** Zählt, welche Antworten eine Seite noch erwartet: „networkidle“ gilt nach dem ersten Laden für immer als erreicht. */
const offen = new WeakMap<Page, Set<Request>>();
function zaehleAnfragen(seite: Page) {
  const menge = new Set<Request>();
  offen.set(seite, menge);
  seite.on("request", (r) => menge.add(r));
  seite.on("requestfinished", (r) => menge.delete(r));
  seite.on("requestfailed", (r) => menge.delete(r));
}

/** Wartet, bis eine Sekunde lang nichts mehr unterwegs ist, höchstens eine Minute. */
async function ruhe(seite: Page) {
  const bis = Date.now() + 60_000;
  for (let still = 0; still < 1200 && Date.now() < bis; still += 100) {
    await seite.waitForTimeout(100);
    if (offen.get(seite)!.size) still = 0;
  }
}

/** Ein Gang in einem eigenen Fenster: die Zeilen der Ausgabe und wie viele Schritte scheiterten. */
async function gehe(gang: Schritt[]) {
  const seite = await browser.newPage({ viewport: { width: BREITE, height: 900 }, locale: "de-DE", timezoneId: "Europe/Berlin" });
  await beobachte(seite);
  zaehleAnfragen(seite);
  if (LANGSAM) await verzoegere(seite);
  const zeilen: string[] = [];
  let schlechte = 0;
  for (const s of gang) {
    await seite.evaluate(() => {
      (window as Messfenster).__verschiebungen = [];
      (window as Messfenster).__absaetze = new Map([...document.querySelectorAll("h1, h2, p")].map((a) => [a, a.getBoundingClientRect().top + scrollY]));
    }).catch(() => {});
    try {
      if (s.adresse) {
        await seite.goto(BASIS + s.adresse, { waitUntil: "domcontentloaded" });
      } else if (s.taste) {
        await seite.keyboard.press(s.taste);
      } else {
        // Auf dem Telefon stehen die Seiten im Menü
        const menue = seite.getByRole("button", { name: "Menü", exact: true });
        const imMenue = s.klick!.kopf && await menue.isVisible();
        if (imMenue) await menue.click();
        const bereich = imMenue ? seite.locator("body") : s.klick!.kopf ? seite.locator("header") : s.klick!.ueberall ? seite.locator("body") : seite.locator("main");
        await bereich.getByRole(s.klick!.rolle, { name: s.klick!.name, exact: true }).filter({ visible: true }).first().click({ timeout: 15000 });
      }
    } catch (e) {
      zeilen.push(`?  ${s.name}: ließ sich nicht ausführen (${(e as Error).message.split("\n")[0]})`);
      schlechte++;
      continue;
    }
    await ruhe(seite);
    const v = await seite.evaluate(() => (window as Messfenster).__verschiebungen!);
    const summe = v.reduce((a, x) => a + x.wert, 0);
    const schlecht = summe > GRENZE;
    if (schlecht) schlechte++;
    zeilen.push(`${schlecht ? "✗" : "✓"}  ${s.name}: ${summe.toFixed(4)}`);
    if (schlecht) {
      const je = new Map<string, number>();
      for (const x of v) for (const w of x.wer) je.set(w, (je.get(w) ?? 0) + x.wert);
      for (const [w, n] of [...je].sort((a, b) => b[1] - a[1]).slice(0, 5)) zeilen.push(`     ${n.toFixed(4)}  ${w}`);
    }
  }
  await seite.close();
  return { zeilen, schlechte };
}
// Nur der erste Gang öffnet eine Reise
const ergebnisse = await inBahnen(gaenge, (g) => g[0].adresse!, gehe);
for (const e of ergebnisse) for (const z of e.zeilen) console.log(z);
const gescheitert = ergebnisse.reduce((n, e) => n + e.schlechte, 0);
await browser.close();
console.log(gescheitert ? `\n${gescheitert} Schritte über ${GRENZE} oder nicht ausführbar.` : `\nKein Schritt über ${GRENZE}.`);
process.exit(gescheitert ? 1 : 0);
