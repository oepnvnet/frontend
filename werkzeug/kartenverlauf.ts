// Prüft, dass die Karte den Verlauf einer gewählten Fahrt neu holt, wenn jemand näher heranzoomt: Der Server
// vereinfacht ihn passend zum Zoom beim Holen (Straßen bis 30 m, Gleise bis 500 m daneben), nah dran läge die Linie
// sonst neben der Straße.
//
//   OEPNV_KARTE=beispiel npm run dev
//   node werkzeug/kartenverlauf.ts http://localhost:5173

import { chromium } from "playwright";
import type { Fahrzeugkachel } from "../src/lib/antworten.ts";

const BASIS = (process.argv[2] ?? "http://localhost:5173").replace(/\/$/, "");
const browser = await chromium.launch();
const seite = await browser.newPage({ viewport: { width: 1280, height: 860 } });
const zooms: number[] = [];
seite.on("request", (r) => {
  const u = new URL(r.url());
  if (u.pathname === "/karte/fahrzeug") zooms.push(+u.searchParams.get("zoom")!);
});
const kachel: Fahrzeugkachel = await (await seite.request.get(BASIS + "/karte/fahrzeuge/5/16/10")).json();
const f = kachel.fahrzeuge[0];
await seite.goto(`${BASIS}/karte?mitte=${f.lat},${f.lon}&zoom=8&fahrzeug=${f.id}`);
await seite.waitForSelector(".tafel", { timeout: 30000 });
await seite.waitForTimeout(1500);
const vorher = zooms.length;
// näher heran wie mit dem Mausrad
const k = await seite.locator(".karte .maplibregl-canvas").boundingBox() ?? (() => { throw new Error("Die Karte ist nicht zu sehen."); })();
await seite.mouse.move(k.x + k.width / 3, k.y + k.height / 2);
for (let i = 0; i < 14; i++) { await seite.mouse.wheel(0, -250); await seite.waitForTimeout(60); }
await seite.waitForTimeout(2500);
const zoom = await seite.evaluate(() => window.__karte?.karte.getZoom());
await browser.close();
const danach = zooms.slice(vorher);
console.log(`Zoom ${zoom?.toFixed(1)}; Verlauf geholt bei Zoom ${zooms.slice(0, vorher).join(", ")}, nach dem Heranzoomen bei ${danach.join(", ") || "keinem"}`);
process.exit(zoom! >= 12 && danach.some((z) => z >= 12) ? 0 : 1);
