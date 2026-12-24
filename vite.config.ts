import type { ServerResponse } from "node:http";
import { defineConfig, type Plugin, type PreviewServer, type ViteDevServer } from "vite";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import type { Fahrzeugklasse } from "@oepnvnet/style";
import type { Kartenstufe } from "./src/lib/antworten.ts";

// Beim Entwickeln beantwortet ein laufender Server die Daten: OEPNV_SERVER, sonst oepnv.net.
const SERVER = process.env.OEPNV_SERVER || "https://oepnv.net";
// Der Kartengrund ist Gigabytes groß: Ein lokaler Server hat ihn nicht, dann hilft OEPNV_GRUND=https://oepnv.net
const GRUND = process.env.OEPNV_GRUND || SERVER;
const DATEN = ["/api/", "/start", "^/zug\\?", "/erkunden/", "/muster", "/karte/", "/orte/", "/kartengrund/", "/reise/", "/editor/", "/teilen", "/statistik", "/vorschau.png", "/vorschau/"];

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
const platzhalter = (): Plugin => ({
  name: "platzhalter",
  apply: "serve",
  transformIndexHtml: (html, { originalUrl }) => {
    const werte: Partial<Record<string, string>> = { ...PLATZHALTER, KANON: PLATZHALTER.ADRESSE + (originalUrl ?? "/"), BILD: PLATZHALTER.ADRESSE + "/vorschau.png" };
    return html.replace(/%%([A-Z]+)%%/g, (alles, n) => werte[n] ?? alles);
  },
});

// Poppins vorab laden: Ohne das zeichnet der Browser erst mit einer Ersatzschrift und springt beim Wechsel
const schriftVorab = (): Plugin => ({
  name: "schrift-vorab",
  apply: "build",
  transformIndexHtml: {
    order: "post",
    handler: (_html, { bundle }) => Object.keys(bundle ?? {})
      .filter((n) => /poppins-[0-9]+-.*\.woff2$/.test(n))
      .map((n) => ({ tag: "link", attrs: { rel: "preload", href: "/" + n, as: "font", type: "font/woff2", crossorigin: "" }, injectTo: "head" })),
  },
});

// Erfundene Fahrzeuge für die Karte, solange der Server sie nicht liefert: OEPNV_KARTE=beispiel npm run dev.
// OEPNV_KARTE_ANZAHL: wie viele gleichzeitig fahren (Vorgabe 8000). OEPNV_KARTE_ALLE=1: jede Klasse schon bei Zoom 0
// als Fahrzeug (für die Messung mit vielen Fahrzeugen auf einmal). Nie in der gebauten Seite.
const kartenBeispiel = (): Plugin => ({
  name: "karten-beispiel",
  configureServer: (server) => beispielDienst(server),
  configurePreviewServer: (server) => beispielDienst(server),
});
async function beispielDienst(server: Pick<ViteDevServer | PreviewServer, "middlewares">) {
  if (process.env.OEPNV_KARTE !== "beispiel") return;
  const { readFileSync } = await import("node:fs");
  const { baueWelt, kachelAntwort, fahrzeugAntwort, TAKT_S } = await import("./werkzeug/kartenbeispiel.ts");
  const { orte } = JSON.parse(readFileSync(new URL("./src/seiten/karte/orte.json", import.meta.url), "utf8"));
  const welt = baueWelt(orte, +(process.env.OEPNV_KARTE_ANZAHL || 8000));
  const alle: Fahrzeugklasse[] = ["zug", "sbahn", "stadtbahn", "bus", "faehre", "sonst"];
  const stufen: Kartenstufe[] = process.env.OEPNV_KARTE_ALLE ? [{ kachel_zoom: 5, ab_zoom: 0, klassen: alle }]
    : [{ kachel_zoom: 5, ab_zoom: 0, klassen: ["zug"] }, { kachel_zoom: 8, ab_zoom: 8, klassen: ["zug", "sbahn", "stadtbahn", "faehre"] }, { kachel_zoom: 10, ab_zoom: 11, klassen: alle }];
  const json = (res: ServerResponse, wert: unknown, status = 200) => {
    const jetzt = Date.now() / 1000, rest = Math.max(1, Math.ceil(TAKT_S - (jetzt % TAKT_S)));
    res.statusCode = status;
    res.setHeader("Content-Type", "application/json");
    res.setHeader("Cache-Control", `public, max-age=${rest}`);
    res.end(JSON.stringify(wert));
  };
  server.middlewares.use((req, res, weiter) => {
    const u = new URL(req.url!, "http://x");
    const jetzt = Date.now() / 1000;
    let m: RegExpMatchArray | null;
    if (u.pathname === "/karte/konfig") return json(res, { fahrzeuge: { takt_s: TAKT_S, stufen }, jetzt: new Date().toISOString() });
    if ((m = u.pathname.match(/^\/karte\/fahrzeuge\/(\d+)\/(\d+)\/(\d+)$/))) {
      const stufe = stufen.find((s) => s.kachel_zoom === +m![1]);
      if (!stufe) return json(res, { fehler: "Diese Kachelstufe gibt es nicht.", code: "eingabe" }, 400);
      return json(res, kachelAntwort(welt, +m[1], +m[2], +m[3], jetzt, stufe.klassen));
    }
    if (u.pathname === "/karte/fahrzeug") {
      const a = fahrzeugAntwort(welt, u.searchParams.get("id") ?? "", jetzt);
      return a ? json(res, a) : json(res, { fehler: "Dieses Fahrzeug fährt gerade nicht.", code: "nicht_gefunden" }, 404);
    }
    weiter();
  });
}

// Eine Aufnahme echter Fahrzeuge abspielen, als liefe sie jetzt: OEPNV_KARTE=aufnahme OEPNV_KARTE_SERVER=<Auskunft ab
// 0.11.0, etwa eine lokale mit der Aufnahme vom 15.12.> OEPNV_KARTE_ZEIT=2026-12-15T08:00+01:00. Die Seite fragt wie
// sonst; der Entwicklungsserver fragt die Auskunft mit zeit= und verschiebt alle Zeiten der Antwort auf jetzt.
const kartenAufnahme = (): Plugin => ({
  name: "karten-aufnahme",
  apply: "serve",
  configureServer(server) {
    if (process.env.OEPNV_KARTE !== "aufnahme") return;
    const quelle = process.env.OEPNV_KARTE_SERVER || "http://127.0.0.1:18283";
    const versatz = Math.floor(Date.now() / 1000) - Math.floor(Date.parse(process.env.OEPNV_KARTE_ZEIT || "2026-12-15T08:00+01:00") / 1000);
    const ZEITEN = new Set(["stand", "naechster", "ab", "an", "ab_soll", "an_soll"]);
    const TEXTZEITEN = new Set(["soll", "ist", "zeit", "bis"]); // der Tafel und der Ausfälle
    const schiebe = (w: unknown): unknown => {
      if (Array.isArray(w)) return w.map(schiebe);
      if (w && typeof w === "object") return Object.fromEntries(Object.entries(w).map(([k, v]) => [k, ZEITEN.has(k) && typeof v === "number" ? v + versatz : TEXTZEITEN.has(k) && typeof v === "string" ? new Date(Date.parse(v) + versatz * 1000).toISOString() : schiebe(v)]));
      return w;
    };
    server.middlewares.use(async (req, res, weiter) => {
      const u = new URL(req.url!, "http://x");
      if (!/^\/karte\/(fahrzeuge?|ausfaelle|linie|tafel)(\/|$)/.test(u.pathname)) return weiter();
      const damals = new Date((Math.floor(Date.now() / 1000) - versatz) * 1000);
      // Ortszeit in Deutschland im Dezember: UTC+1
      u.searchParams.set("zeit", new Date(damals.getTime() + 3600e3).toISOString().slice(0, 19) + "+01:00");
      try {
        const antwort = await fetch(quelle + u.pathname + u.search);
        const text = await antwort.text();
        res.statusCode = antwort.status;
        res.setHeader("Content-Type", "application/json");
        res.setHeader("Cache-Control", "no-store");
        res.end(antwort.ok ? JSON.stringify(schiebe(JSON.parse(text))) : text);
      } catch (e) {
        res.statusCode = 502;
        res.end(JSON.stringify({ fehler: "Die Auskunft mit der Aufnahme antwortet nicht: " + (e as Error).message }));
      }
    });
  },
});

// Den Kartengrund aus einer eigenen Datei: OEPNV_KARTENGRUND=<Datei.pmtiles>, etwa ein kleiner Auszug, den
// "pmtiles extract https://build.protomaps.com/<Tag>.pmtiles auszug.pmtiles --bbox=… --maxzoom=…" macht. Ohne die
// Variable geht /kartengrund/ wie die Daten an OEPNV_SERVER. Beantwortet Range-Anfragen wie Caddy auf dem Server.
const kartengrund = (): Plugin => ({
  name: "kartengrund",
  configureServer: (server) => kartengrundDienst(server),
  configurePreviewServer: (server) => kartengrundDienst(server),
});
async function kartengrundDienst(server: Pick<ViteDevServer | PreviewServer, "middlewares">) {
  const datei = process.env.OEPNV_KARTENGRUND;
  if (!datei) return;
  const { createReadStream, statSync } = await import("node:fs");
  const { basename } = await import("node:path");
  const name = basename(datei);
  server.middlewares.use((req, res, weiter) => {
    const pfad = new URL(req.url!, "http://x").pathname;
    if (pfad === "/kartengrund/stand.json") {
      res.setHeader("Content-Type", "application/json");
      return res.end(JSON.stringify({ datei: name, stand: "lokal" }));
    }
    if (pfad !== "/kartengrund/" + name) return weiter();
    const groesse = statSync(datei).size;
    const m = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range ?? "");
    res.setHeader("Accept-Ranges", "bytes");
    res.setHeader("Content-Type", "application/octet-stream");
    if (!m) { res.setHeader("Content-Length", groesse); return createReadStream(datei).pipe(res); }
    const von = +m[1], bis = Math.min(m[2] ? +m[2] : groesse - 1, groesse - 1);
    if (von >= groesse) { res.statusCode = 416; res.setHeader("Content-Range", `bytes */${groesse}`); return res.end(); }
    res.statusCode = 206;
    res.setHeader("Content-Range", `bytes ${von}-${bis}/${groesse}`);
    res.setHeader("Content-Length", bis - von + 1);
    createReadStream(datei, { start: von, end: bis }).pipe(res);
  });
}

export default defineConfig(({ mode }) => ({
  plugins: [svelte(), platzhalter(), schriftVorab(), kartenBeispiel(), kartenAufnahme(), kartengrund()],
  resolve: mode === "test" ? { conditions: ["browser"] } : {},
  server: {
    proxy: Object.fromEntries(DATEN.map((p) => [p, { target: p === "/kartengrund/" ? GRUND : SERVER, changeOrigin: true }])),
  },
  // MapLibre (nur auf /karte geladen) ist allein 1,1 MB groß
  build: { chunkSizeWarningLimit: 1200 },
  test: {
    // Nur Tests, die Bausteine zeichnen, brauchen einen Browser; sie sagen es in ihrer ersten Zeile (@vitest-environment jsdom)
    environment: "node",
    pool: "threads",
    include: ["src/**/*.test.ts"],
  },
}));
