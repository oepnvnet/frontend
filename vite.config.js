import { defineConfig } from "vite";
import { svelte } from "@sveltejs/vite-plugin-svelte";

// Beim Entwickeln beantwortet ein laufender Server die Daten: OEPNV_SERVER, sonst oepnv.net.
const SERVER = process.env.OEPNV_SERVER || "https://oepnv.net";
const DATEN = ["/start", "/erkunden/", "/muster", "/karte/", "/reise/", "/editor/", "/teilen", "/statistik", "/vorschau.png", "/vorschau/"];

// Der Server setzt die Platzhalter %%…%% beim Ausliefern. Beim Entwickeln stehen hier feste Werte.
const PLATZHALTER = {
  NAME: "oepnv.net",
  TITEL: "oepnv.net: Wie pünktlich fahren Bus und Bahn?",
  BESCHREIBUNG: "Pünktlichkeit, Ausfälle und Gleiswechsel im öffentlichen Verkehr in Deutschland, aus den Daten jedes Tages.",
  ADRESSE: "http://localhost:5173",
  QUELLCODE: "https://github.com/oepnvnet",
  STRUKTUR: "{}",
};

// Kanon und Vorschaubild setzt der Server je Adresse; beim Entwickeln genügt die Adresse selbst und das Bild der Startseite
const platzhalter = () => ({
  name: "platzhalter",
  apply: "serve",
  transformIndexHtml: (html, { originalUrl }) => {
    const werte = { ...PLATZHALTER, KANON: PLATZHALTER.ADRESSE + (originalUrl ?? "/"), BILD: PLATZHALTER.ADRESSE + "/vorschau.png" };
    return html.replace(/%%([A-Z]+)%%/g, (alles, n) => werte[n] ?? alles);
  },
});

// Poppins vorab laden: Ohne das zeichnet der Browser erst mit einer Ersatzschrift und springt beim Wechsel
const schriftVorab = () => ({
  name: "schrift-vorab",
  apply: "build",
  transformIndexHtml: {
    order: "post",
    handler: (html, { bundle }) => Object.keys(bundle ?? {})
      .filter((n) => /poppins-[0-9]+-.*\.woff2$/.test(n))
      .map((n) => ({ tag: "link", attrs: { rel: "preload", href: "/" + n, as: "font", type: "font/woff2", crossorigin: "" }, injectTo: "head" })),
  },
});

export default defineConfig(({ mode }) => ({
  plugins: [svelte(), platzhalter(), schriftVorab()],
  resolve: mode === "test" ? { conditions: ["browser"] } : {},
  server: {
    proxy: Object.fromEntries(DATEN.map((p) => [p, { target: SERVER, changeOrigin: true }])),
  },
  test: {
    environment: "jsdom",
    include: ["src/**/*.test.js"],
  },
}));
