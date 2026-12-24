// Prüft, dass die Tafel des gewählten Fahrzeugs nichts von ihm verdeckt: Kommt es aus der Adresse, liegen die Halte
// seiner Fahrt (ohne mitte) oder die Mitte aus der Adresse (mit mitte) im freien Teil der Karte, rechts neben der Tafel (breit) oder
// über ihr (schmal). Dazu, dass „Zurück“ im Browser die Tafel eines angeklickten Fahrzeugs schließt.
//
//   OEPNV_KARTE=beispiel npm run dev
//   node werkzeug/kartentafel.ts http://localhost:5173

import { chromium, type Page } from "playwright";
import type { Fahrzeugkachel } from "../src/lib/antworten.ts";

const B = (process.argv[2] ?? "http://localhost:5173").replace(/\/$/, "");
const browser = await chromium.launch();
let fehler = 0;
for (const [w, h] of [[1440, 900], [360, 740]]) {
  for (const mitMitte of [false, true]) {
    const s = await (await browser.newContext({ viewport: { width: w, height: h } })).newPage();
    const t: Fahrzeugkachel = await (await s.request.get(B + "/karte/fahrzeuge/5/16/10")).json();
    const f = t.fahrzeuge[3];
    await s.goto(`${B}/karte?fahrzeug=${f.id}` + (mitMitte ? `&mitte=${f.lat},${f.lon}&zoom=13` : ""));
    await s.waitForTimeout(5000);
    const r = await s.evaluate(([lon, lat, mitMitte]: [number, number, boolean]) => {
      const { karte } = window.__karte!, c = karte.getContainer().getBoundingClientRect(), t = document.querySelector(".tafel")!.getBoundingClientRect();
      const frei = (p: { x: number; y: number }) => c.x + p.x >= c.x && c.y + p.y >= c.y && (innerWidth > 760 ? c.x + p.x < t.x : c.y + p.y < t.y);
      const pts = mitMitte ? [karte.project([lon, lat])] : karte.querySourceFeatures("halte").map((q) => karte.project((q.geometry as GeoJSON.Point).coordinates as [number, number]));
      return { n: pts.length, frei: pts.every(frei) };
    }, [f.lon, f.lat, mitMitte] as [number, number, boolean]);
    console.log(w, mitMitte ? "Mitte aus der Adresse" : "Fahrt gepasst", r.n, !r.n ? "KEINE HALTE GEZEICHNET" : r.frei ? "frei" : "UNTER DER TAFEL");
    if (!r.frei || !r.n) fehler++;
    if (!mitMitte) fehler += await pruefeHalte(s, w);
  }
}
fehler += await pruefeZurueck();
await browser.close();
process.exit(fehler ? 1 : 0);

// Die Halte der Tafel: jeder Punkt mittig auf der Linie und auf der Höhe der ersten Zeile seines Namens, das Fahrzeug
// im Kopf über der Linie und auf der Höhe der ersten Zeile des Titels. Gibt die Zahl der Fehler zurück.
async function pruefeHalte(s: Page, w: number) {
  await s.waitForSelector(".tafel .halte li", { timeout: 20000 });
  const r = await s.evaluate(() => {
    const box = (e: Element) => e.getBoundingClientRect();
    const ersteZeile = (e: Element) => { const g = document.createRange(); g.selectNodeContents(e); const z = g.getClientRects()[0]; return z.top + z.height / 2; };
    const fehl: string[] = [];
    // die Linie, ob sie die ganze Liste entlang oder von Halt zu Halt gezeichnet ist
    const ol = document.querySelector(".tafel .halte")!, o = getComputedStyle(ol, "::before");
    let linieX = o.content === "none" ? null : box(ol).left + parseFloat(o.left) + parseFloat(o.width) / 2;
    for (const li of document.querySelectorAll(".tafel .halte li")) {
      const p = getComputedStyle(li, "::before"), l = getComputedStyle(li, "::after"), b = box(li);
      const px = b.left + parseFloat(p.left) + parseFloat(p.width) / 2, py = b.top + parseFloat(p.top) + parseFloat(p.height) / 2;
      if (l.content !== "none" && l.display !== "none") linieX = b.left + parseFloat(l.left) + parseFloat(l.width) / 2;
      if (linieX != null && Math.abs(px - linieX) > 0.5) fehl.push(`Halt neben der Linie (${px} statt ${linieX})`);
      if (Math.abs(py - ersteZeile(li.querySelector(".name")!)) > 1) fehl.push("Halt nicht auf der Höhe seines Namens");
    }
    const f = box(document.querySelector(".tafel header .fahrzeug")!);
    if (Math.abs(f.top + f.height / 2 - ersteZeile(document.querySelector(".tafel h2")!)) > 1) fehl.push("Fahrzeug nicht auf der Höhe des Titels");
    if (linieX != null && Math.abs(f.left + f.width / 2 - linieX) > 0.5) fehl.push("Fahrzeug nicht über der Linie");
    return fehl;
  });
  console.log(w, "Halte der Tafel", r.length ? r.join(", ") : "auf der Linie");
  return r.length;
}

// Ein Klick auf ein Fahrzeug öffnet seine Tafel und legt einen Eintrag im Verlauf an; einmal zurück schließt sie wieder
async function pruefeZurueck() {
  const s = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await s.goto(`${B}/karte?mitte=51.3,9.5&zoom=8`);
  await s.waitForFunction(() => window.__karte && window.__karte.flotte.liste.length > 5, null, { timeout: 30000 });
  await s.waitForTimeout(1000);
  // Ein Fahrzeug, das für sich steht: auf einem Punkt mit mehreren käme erst die Liste
  const wo = await s.evaluate(() => {
    const { karte, flotte, lageVon } = window.__karte!, r = karte.getContainer().getBoundingClientRect();
    const p = flotte.liste.map((f) => karte.project(lageVon(f.id)!)).filter((q) => q.x > 200 && q.x < 900 && q.y > 100 && q.y < 500);
    const frei = p.find((q) => p.every((x) => x === q || Math.hypot(x.x - q.x, x.y - q.y) > 40))!;
    return { x: r.x + frei.x, y: r.y + frei.y };
  });
  await s.mouse.click(wo.x, wo.y);
  await s.waitForSelector(".tafel h2", { timeout: 5000 });
  await s.waitForTimeout(1000);
  await s.goBack();
  await s.waitForTimeout(1000);
  const offen = await s.locator(".tafel").count(), fahrzeug = new URL(s.url()).searchParams.get("fahrzeug");
  console.log("Zurück", offen || fahrzeug ? "SCHLIESST DIE TAFEL NICHT" : "schließt die Tafel");
  return offen || fahrzeug ? 1 : 0;
}
