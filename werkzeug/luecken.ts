// Prüft jede Seite bei 360 und 1440 Pixeln Breite auf große Lücken: zwischen dem Ende des Inhalts und dem Fuß, und
// leere Streifen zwischen zwei Teilen des Inhalts. Lange Seiten dürfen lang sein, aber nirgends leer.
//
//   npm run dev
//   node werkzeug/luecken.ts http://localhost:5173

import { chromium } from "playwright";
import { inBahnen } from "./bahnen.ts";

const BASIS = (process.argv[2] ?? "http://localhost:5173").replace(/\/$/, "");
const BREITEN = [360, 1440];
// So viel Leere ist erlaubt: am Ende vor dem Fuß und zwischen zwei Teilen
const ENDE = 120, STREIFEN = 120;
const gestern = new Date(Date.now() - 864e5).toLocaleDateString("sv-SE", { timeZone: "Europe/Berlin" });
const SEITEN = ["/", "/ort/K%C3%B6ln", "/ort/K%C3%B6ln%20Hbf", "/verbindung", "/zahlen", `/zahlen?tag=${gestern}`, "/erkunden", "/abfrage", "/lage", "/aufzuege", "/api", "/zusammenhaenge",
  "/linie/RE5%20%C2%B7%20National%20Express", "/zug/ICE%20578"];

function messe({ ende, streifen }: { ende: number; streifen: number }) {
  const main = document.querySelector("main")!, fuss = document.querySelector("footer")!;
  const sichtbar = (e: Element) => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.height > 0 && r.width > 0 && s.visibility !== "hidden" && s.opacity !== "0"; };
  // Inhalt: Elemente ohne sichtbare Kinder mit Fläche, Elemente mit eigenem Text (eine Überschrift, deren fetter Teil erst
  // in der vierten Zeile steht, ist ab der ersten Zeile Inhalt), dazu Bilder und Grafiken
  const eigenerText = (e: Element) => [...e.childNodes].some((k) => k.nodeType === 3 && k.textContent!.trim());
  const teile = [...main.querySelectorAll("*")].filter((e) => sichtbar(e) && (e.matches("svg, img, input, button, a, i") || eigenerText(e) || ![...e.children].some(sichtbar)) && (e.textContent.trim() || e.matches("svg, img, input, button, i")));
  const kanten = teile.map((e) => { const r = e.getBoundingClientRect(); return [r.top + scrollY, r.bottom + scrollY]; }).sort((a, b) => a[0] - b[0]);
  const befunde = [];
  let unten = kanten.length ? kanten[0][1] : 0;
  for (const [o, u] of kanten) {
    if (o - unten > streifen) befunde.push(`leerer Streifen von ${Math.round(o - unten)} px bei y=${Math.round(unten)}`);
    unten = Math.max(unten, u);
  }
  const fussOben = fuss.getBoundingClientRect().top + scrollY;
  if (fussOben - unten > ende) befunde.push(`${Math.round(fussOben - unten)} px leer vor dem Fuß`);
  return befunde;
}

const browser = await chromium.launch();
const aufgaben = BREITEN.flatMap((breite) => SEITEN.map((weg) => ({ breite, weg })));
const ergebnisse = await inBahnen(aufgaben, (a) => a.weg, async ({ breite, weg }) => {
  const seite = await browser.newPage({ viewport: { width: breite, height: 900 } });
  await seite.goto(BASIS + weg, { waitUntil: "networkidle", timeout: 120000 });
  await seite.waitForTimeout(4000);
  const befunde = await seite.evaluate(messe, { ende: ENDE, streifen: STREIFEN });
  await seite.close();
  return befunde;
});
let fehler = 0;
aufgaben.forEach(({ breite, weg }, i) => {
  console.log(`${ergebnisse[i].length ? "✗" : "✓"}  ${weg} @${breite}`);
  for (const b of ergebnisse[i]) console.log(`     ${b}`);
  fehler += ergebnisse[i].length;
});
await browser.close();
console.log(fehler ? `\n${fehler} Befunde.` : "\nKeine großen Lücken.");
process.exit(fehler ? 1 : 0);
