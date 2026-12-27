// Prüft jede Seite bei 360, 768, 1280 und 1920 Pixeln Breite: läuft etwas über den Rand, liegt Text auf Text?
// Verglichen werden die Kästen aller sichtbaren Texte, auch in Grafiken (SVG). Jede Seite wird einmal geladen
// und dann auf die Breiten gezogen.
//
//   npm run dev
//   node werkzeug/ueberlappung.ts http://localhost:5173

import { chromium } from "playwright";
import { inBahnen } from "./bahnen.ts";

const BASIS = (process.argv[2] ?? "http://localhost:5173").replace(/\/$/, "");
const BREITEN = [360, 768, 1280, 1920];
const gestern = new Date(Date.now() - 86400000).toLocaleDateString("sv-SE", { timeZone: "Europe/Berlin" });
const SEITEN = [
  "/", `/?tag=${gestern}`, `/ort/K%C3%B6ln?tag=${gestern}`, "/verbindung", "/zahlen", `/zahlen?tag=${gestern}`,
  `/erkunden?von=${gestern}&bis=${gestern}`, `/abfrage?von=${gestern}&bis=${gestern}&je=gattung`, `/lage?tag=${gestern}`, "/karte", "/api", "/zusammenhaenge",
];

type Kasten = Pick<DOMRect, "left" | "top" | "right" | "bottom" | "width" | "height">;

function befunde() {
  const breite = document.documentElement.clientWidth;
  const sichtbar = (el: Element) => {
    for (let e: Element | null = el; e && e !== document.body; e = e.parentElement) {
      const s = getComputedStyle(e);
      if (s.display === "none" || s.visibility === "hidden" || Number(s.opacity) === 0 || (e as HTMLElement).hidden) return false;
      // Der Inhalt eines geschlossenen <details> wird nicht gezeichnet, nur seine Zusammenfassung
      if (e.parentElement?.tagName === "DETAILS" && !(e.parentElement as HTMLDetailsElement).open && e.tagName !== "SUMMARY") return false;
    }
    return true;
  };
  // Der sichtbare Teil eines Textkastens: geschnitten an jedem Vorfahren, der Überstehendes verbirgt (Auslassungspunkte,
  // Masken, clip-path)
  const geschnitten = (el: Element, k: DOMRect) => {
    let l = k.left, o = k.top, r = k.right, u = k.bottom;
    for (let e: Element | null = el; e && e !== document.body; e = e.parentElement) {
      const s = getComputedStyle(e);
      // Auch eine Maske (etwa das Fenster des Zählers) verbirgt, was außerhalb des Kastens liegt
      const maske = (s.maskImage || s.webkitMaskImage || "none") !== "none" || s.clipPath !== "none";
      if (s.overflowX !== "visible" || s.overflowY !== "visible" || maske) {
        const q = e.getBoundingClientRect();
        l = Math.max(l, q.left); o = Math.max(o, q.top); r = Math.min(r, q.right); u = Math.min(u, q.bottom);
      }
    }
    return { left: l, top: o, right: r, bottom: u, width: r - l, height: u - o };
  };
  const texte: { el: Element; k: Kasten; text: string; voll: DOMRect }[] = [];
  const gang = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = gang.nextNode(); n; n = gang.nextNode()) {
    if (!n.textContent!.trim() || !n.parentElement || !sichtbar(n.parentElement)) continue;
    if (n.parentElement.closest("script, style, [popover], dialog:not([open])")) continue;
    const r = document.createRange();
    r.selectNodeContents(n);
    // Der Kasten eines Texts ist so hoch wie die Schrift mit Ober- und Unterlänge. In enger Zeile (die großen Ziffern des
    // Zählers) ragt er über die Zeile hinaus, ohne dass dort etwas zu sehen ist: gezählt wird höchstens die Zeile
    const zeile = parseFloat(getComputedStyle(n.parentElement).lineHeight);
    for (const kasten of r.getClientRects()) {
      const zuHoch = zeile > 0 ? Math.max(0, kasten.height - zeile) / 2 : 0;
      const k = new DOMRect(kasten.x, kasten.y + zuHoch, kasten.width, kasten.height - 2 * zuHoch);
      const g = geschnitten(n.parentElement, k);
      if (g.width > 1 && g.height > 1) texte.push({ el: n.parentElement, k: g, text: n.textContent!.trim().slice(0, 40), voll: k });
    }
  }
  const aus: string[] = [];
  if (document.documentElement.scrollWidth > breite + 1) aus.push(`Seite ${document.documentElement.scrollWidth} breit statt ${breite}`);
  for (const t of texte) {
    if (t.k.right > breite + 1 || t.k.left < -1) aus.push(`über den Rand: „${t.text}“ ${Math.round(t.k.left)}..${Math.round(t.k.right)}`);
  }
  for (let i = 0; i < texte.length; i++) {
    for (let j = i + 1; j < texte.length; j++) {
      const a = texte[i], b = texte[j];
      if (a.el === b.el || a.el.contains(b.el) || b.el.contains(a.el)) continue;
      const w = Math.min(a.k.right, b.k.right) - Math.max(a.k.left, b.k.left);
      const h = Math.min(a.k.bottom, b.k.bottom) - Math.max(a.k.top, b.k.top);
      // Zeilen eines Absatzes berühren sich bei enger Zeilenhöhe; gezählt wird, was sich deutlich deckt
      if (w > 2 && h > 0.3 * Math.min(a.k.height, b.k.height)) aus.push(`Text auf Text: „${a.text}“ und „${b.text}“`);
    }
  }
  return [...new Set(aus)];
}

const browser = await chromium.launch();
const ergebnisse = await inBahnen(SEITEN, (pfad) => pfad, async (pfad) => {
  const seite = await browser.newPage({ viewport: { width: 1280, height: 900 }, locale: "de-DE", timezoneId: "Europe/Berlin" });
  await seite.goto(BASIS + pfad, { waitUntil: "networkidle", timeout: 120000 }).catch(() => {});
  await seite.waitForTimeout(2500);
  const jeBreite: string[][] = [];
  for (const b of BREITEN) {
    await seite.setViewportSize({ width: b, height: 900 });
    await seite.waitForTimeout(600);
    jeBreite.push(await seite.evaluate(befunde));
  }
  await seite.close();
  return jeBreite;
});
let fehler = 0;
SEITEN.forEach((pfad, i) => BREITEN.forEach((b, j) => {
  const liste = ergebnisse[i][j];
  fehler += liste.length;
  console.log(`${liste.length ? "✗" : "✓"}  ${pfad} @${b}`);
  for (const z of liste.slice(0, 8)) console.log("     " + z);
}));
await browser.close();
console.log(fehler ? `\n${fehler} Befunde.` : "\nNichts läuft über, kein Text liegt auf anderem.");
process.exit(fehler ? 1 : 0);
