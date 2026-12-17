// Prüft, dass die Tafel des gewählten Fahrzeugs nichts von ihm verdeckt: Kommt es aus der Adresse, liegen die Halte
// seiner Fahrt (ohne mitte) oder es selbst (mit mitte) im freien Teil der Karte, rechts neben der Tafel (breit) oder
// über ihr (schmal).
//
//   OEPNV_KARTE=beispiel npm run dev
//   node werkzeug/kartentafel.js http://localhost:5173

import { chromium } from "playwright";

const B = (process.argv[2] ?? "http://localhost:5173").replace(/\/$/, "");
const browser = await chromium.launch();
let fehler = 0;
for (const [w, h] of [[1440, 900], [360, 740]]) {
  for (const mitMitte of [false, true]) {
    const s = await (await browser.newContext({ viewport: { width: w, height: h } })).newPage();
    const t = await (await s.request.get(B + "/karte/fahrzeuge/5/16/10")).json();
    const f = t.fahrzeuge[3];
    await s.goto(`${B}/karte?fahrzeug=${f.id}` + (mitMitte ? `&mitte=${f.lat},${f.lon}&zoom=13` : ""));
    await s.waitForTimeout(5000);
    const r = await s.evaluate(([id, mitMitte]) => {
      const { karte, lageVon } = window.__karte, c = karte.getContainer().getBoundingClientRect(), t = document.querySelector(".tafel").getBoundingClientRect();
      const frei = (p) => c.x + p.x >= c.x && c.y + p.y >= c.y && (innerWidth > 760 ? c.x + p.x < t.x : c.y + p.y < t.y);
      const pts = mitMitte ? [karte.project(lageVon(id))] : karte.querySourceFeatures("halte").map((q) => karte.project(q.geometry.coordinates));
      return { n: pts.length, frei: pts.every(frei) };
    }, [f.id, mitMitte]);
    console.log(w, mitMitte ? "Fahrzeug aus der Adresse" : "Fahrt gepasst", r.n, r.frei ? "frei" : "UNTER DER TAFEL");
    if (!r.frei) fehler++;
  }
}
await browser.close();
process.exit(fehler ? 1 : 0);
