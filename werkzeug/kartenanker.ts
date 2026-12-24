// Prüft, dass jedes Schild über der Karte an seinem Ort bleibt, während jemand die Karte zieht und zoomt: In jedem
// Bild, das MapLibre zeichnet, wird die Lage des Schilds mit der Stelle verglichen, an der sein Fahrzeug in eben diesem
// Bild steht. Ein Schild, das ein Bild hinterherhinkt oder an der Stelle des Mauszeigers stehen bleibt, fällt auf.
// Die Namen der Orte zeichnet MapLibre selbst in die Karte; stünden sie wieder als Elemente darüber, prüft diese
// Prüfung sie mit (Hamburg).
//
//   OEPNV_KARTE=beispiel npm run dev
//   node werkzeug/kartenanker.ts http://localhost:5173
//
// Scheitert, wenn ein Schild in einem Bild mehr als GRENZE Bildpunkte neben seinem Ort steht.

import { chromium } from "playwright";

/** Abstände in Pixeln je Bild, von der Seite aus gemessen. */
type Messfenster = Window & { __versatz?: Record<"schild" | "namen", number[]> };

const GRENZE = 1.5;
const BASIS = (process.argv[2] ?? "http://localhost:5173").replace(/\/$/, "");

const browser = await chromium.launch({ args: ["--enable-gpu", "--ignore-gpu-blocklist"] });
const seite = await browser.newPage({ viewport: { width: 1280, height: 860 }, locale: "de-DE" });
await seite.goto(BASIS + "/karte?mitte=53.55,10.0&zoom=12");
await seite.waitForFunction(() => window.__karte?.karte?.loaded() && window.__karte.flotte.anzahl > 20, null, { timeout: 30000 });
await seite.waitForTimeout(1500);

// Ein Fahrzeug nahe der Mitte, ohne Nachbarn im Umkreis von 30 Bildpunkten, damit der Zeiger genau dieses trifft
const ziel = await seite.evaluate(() => {
  const { karte, flotte, lageVon } = window.__karte!;
  const { width, height } = karte.getContainer().getBoundingClientRect();
  const punkte = [...flotte.fahrzeuge.keys()].map((id) => {
    const l = lageVon(id);
    if (!l) return null;
    const p = karte.project(l);
    return { id, x: p.x, y: p.y };
  }).filter((p) => p !== null).filter((p) => p.x > width * 0.3 && p.x < width * 0.7 && p.y > height * 0.3 && p.y < height * 0.7);
  const frei = punkte.filter((p) => punkte.every((q) => q === p || Math.hypot(q.x - p.x, q.y - p.y) > 30));
  return frei.sort((a, b) => Math.hypot(a.x - width / 2, a.y - height / 2) - Math.hypot(b.x - width / 2, b.y - height / 2))[0] ?? null;
});
if (!ziel) throw new Error("Kein einzeln stehendes Fahrzeug nahe der Mitte gefunden.");

await seite.evaluate((id) => {
  const { karte, lageVon } = window.__karte!;
  const rahmen = () => karte.getContainer().getBoundingClientRect();
  (window as Messfenster).__versatz = { schild: [], namen: [] };
  // Nach dem Zeichnen jedes Bilds: Wo steht das Schild, wo das Fahrzeug? (Das Schild hat 14 px Abstand zum Punkt.)
  karte.on("render", () => {
    const r = rahmen();
    const schild = document.querySelector(".zeiger");
    // Das Fahrzeug, an dem das Schild gerade steht (nach dem Zoomen kann es ein anderes unter dem Zeiger sein)
    const lage = lageVon(window.__karte!.schildAn ?? id);
    if (schild && lage && getComputedStyle(schild).visibility !== "hidden") {
      const s = schild.getBoundingClientRect(), p = karte.project(lage);
      (window as Messfenster).__versatz!.schild.push(Math.hypot(s.x - 14 - r.x - p.x, s.y - 14 - r.y - p.y));
    }
    const name = [...document.querySelectorAll(".namen span")].find((e) => e.textContent === "Hamburg");
    if (name) {
      const s = name.getBoundingClientRect(), p = karte.project([9.997, 53.551]);
      (window as Messfenster).__versatz!.namen.push(Math.hypot(s.x + s.width / 2 - r.x - p.x, s.y + s.height / 2 - r.y - p.y));
    }
  });
}, ziel.id);

const k = await seite.locator(".karte .maplibregl-canvas").boundingBox() ?? (() => { throw new Error("Die Karte ist nicht zu sehen."); })();
const x = k.x + ziel.x, y = k.y + ziel.y;
await seite.mouse.move(x, y);
await seite.waitForSelector(".zeiger", { timeout: 5000 });
// Ziehen: Der Zeiger nimmt das Fahrzeug mit, das Schild muss in jedem Bild an ihm hängen
await seite.mouse.down();
for (let i = 1; i <= 25; i++) { await seite.mouse.move(x + i * 9, y + i * 5); await seite.waitForTimeout(16); }
await seite.mouse.up();
await seite.waitForTimeout(600);
// Zoomen mit dem Rad an einer anderen Stelle: Das Fahrzeug wandert über den Schirm, das Schild mit
await seite.mouse.move(k.x + k.width * 0.25, k.y + k.height * 0.3, { steps: 1 });
for (let i = 0; i < 5; i++) { await seite.mouse.wheel(0, -100); await seite.waitForTimeout(40); }
await seite.waitForTimeout(800);

const v = await seite.evaluate(() => (window as Messfenster).__versatz!);
await browser.close();

let fehler = 0;
for (const [was, liste] of Object.entries(v)) {
  if (!liste.length) continue;
  const groesster = Math.max(...liste), daneben = liste.filter((d) => d > GRENZE).length;
  console.log(`${was}: ${liste.length} Bilder, größter Abstand ${groesster.toFixed(1)} px, ${daneben} Bilder über ${GRENZE} px`);
  if (daneben) fehler++;
}
if (v.schild.length < 20) { console.log(`Das Schild war nur in ${v.schild.length} Bildern zu sehen; die Prüfung braucht mindestens 20.`); fehler++; }
process.exit(fehler ? 1 : 0);
