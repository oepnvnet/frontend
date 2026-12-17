import { defineConfig } from "vite";
import { svelte } from "@sveltejs/vite-plugin-svelte";

// Beim Entwickeln beantwortet ein laufender Server die Daten: OEPNV_SERVER, sonst oepnv.net.
const SERVER = process.env.OEPNV_SERVER || "https://oepnv.net";
const DATEN = ["/start", "/erkunden/", "/muster", "/karte/", "/reise/", "/editor/", "/teilen", "/statistik", "/vorschau.png"];

// Der Server setzt die Platzhalter %%…%% beim Ausliefern. Beim Entwickeln stehen hier feste Werte.
const PLATZHALTER = {
  NAME: "oepnv.net",
  TITEL: "oepnv.net: Wie pünktlich fahren Bus und Bahn?",
  BESCHREIBUNG: "Pünktlichkeit, Ausfälle und Gleiswechsel im öffentlichen Verkehr in Deutschland, aus den Daten jedes Tages.",
  ADRESSE: "http://localhost:5173",
  QUELLCODE: "https://github.com/oepnvnet",
  STRUKTUR: "{}",
};

const platzhalter = () => ({
  name: "platzhalter",
  apply: "serve",
  transformIndexHtml: (html) => html.replace(/%%([A-Z]+)%%/g, (alles, n) => PLATZHALTER[n] ?? alles),
});

export default defineConfig(({ mode }) => ({
  plugins: [svelte(), platzhalter()],
  resolve: mode === "test" ? { conditions: ["browser"] } : {},
  server: {
    proxy: Object.fromEntries(DATEN.map((p) => [p, { target: SERVER, changeOrigin: true }])),
  },
  test: {
    environment: "jsdom",
    include: ["src/**/*.test.js"],
  },
}));
