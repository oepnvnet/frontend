<script lang="ts">
  import { Bahnhofsuhr, Linie, Symbol, Verweis, Zaehler } from "@oepnvnet/style";
  import Platz from "./Platz.svelte";
  import { aufzeichnung, codeAdresse, fremdBetrieben } from "./aufzeichnung.ts";
  import { hole } from "./daten.ts";
  import { weg } from "./weg.svelte.ts";
  import type { SymbolName } from "@oepnvnet/style";
  import type { Startzahlen } from "./antworten.ts";

  /**
   * Der Fuß jeder Seite: die Seiten als Halte einer Linie bis zur Bahnhofsuhr (Linie aus @oepnvnet/style), darunter drei
   * Spalten: was gesammelt ist, mit dem Zähler, der mit der Rate des Servers weiterläuft, woher die Daten kommen (mit den
   * Lizenzen, die die Quellen verlangen), und dass der Code offen ist, mit oepnv.net auf Bluesky und Instagram.
   * Dort steht auch der eine Verweis zur Seite /api.
   * Ein Verweis führt zum Code: auf oepnv.net zu allen Projekten auf GitHub, bei anderen Betreibern zum Code ihrer
   * laufenden Version (codeAdresse). „Betrieben mit oepnv.net“ verlangt die NOTICE des Servers von allen, die die
   * Software für andere betreiben; auf oepnv.net selbst sagt der Satz darunter dasselbe.
   */
  const HALTE = [
    { wert: "ueberblick", name: "Überblick", href: "/" },
    { wert: "verbindung", name: "Reise", href: "/verbindung" },
    { wert: "zahlen", name: "Zahlen", href: "/zahlen" },
  ];
  const SOZIAL: { symbol: SymbolName; name: string; href: string }[] = [
    { symbol: "bluesky", name: "oepnv.net auf Bluesky", href: "https://bsky.app/profile/oepnv.net" },
    { symbol: "instagram", name: "oepnv.net auf Instagram", href: "https://www.instagram.com/oepnvnet" },
  ];

  // host: wo die Seite läuft. Läuft sie nicht auf oepnv.net, betreibt sie jemand anderes mit dieser Software
  interface Props {
    host?: string;
  }

  let { host = location.hostname }: Props = $props();
  const fremd = $derived(fremdBetrieben(host));
  const code = $derived(codeAdresse(host, document.querySelector<HTMLMetaElement>('meta[name="quellcode"]')?.content));

  // Ein Ort gehört zum Überblick
  const aktuell = $derived(weg.seite === "ort" ? "ueberblick" : weg.seite);

  // So oft kommt eine frische Zählung; der Zähler läuft bis zum erwarteten nächsten Stand und wartet dort
  const TAKT = 60_000;

  // Stand der Aufzeichnung: der Beginn und die erste Messung aus /start/zahlen, danach jede Minute und beim Zurückkehren
  // in den Reiter eine frische Zählung aus /start/live
  let antwort = $state<Startzahlen | null>(null);
  let messung = $state<{ wert: number; rate: number; zeit: number } | null>(null);
  let fehlt = $state(false);
  const stand = $derived(aufzeichnung(antwort, 0));

  $effect(() => {
    hole("/start/zahlen").then((d) => {
      antwort = d;
      messung = { wert: d.zeilen_gesamt, rate: Math.max(0, d.zeilen_je_s ?? 0), zeit: Date.now() - Math.max(0, d.alter_s ?? 0) * 1000 };
    }, () => { fehlt = true; });
  });

  $effect(() => {
    const frisch = () => {
      if (document.hidden) return;
      // Fehlt eine Zählung, läuft der Zähler bis zum erwarteten Stand und wartet auf die nächste
      hole("/start/live").then((l) => { messung = { wert: l.zeilen_gesamt, rate: Math.max(0, l.zeilen_je_s ?? 0), zeit: Date.now() }; }, () => {});
    };
    const uhr = setInterval(frisch, TAKT);
    document.addEventListener("visibilitychange", frisch);
    return () => { clearInterval(uhr); document.removeEventListener("visibilitychange", frisch); };
  });
</script>

<footer class="fuss">
  <div class="innen">
    <Linie halte={HALTE} {aktuell} name="Seiten im Fuß">
      {#snippet ende()}<Bahnhofsuhr />{/snippet}
    </Linie>

    <div class="spalten">
      <section>
        <h2>Was wir sammeln</h2>
        <p>
          <Platz laengster="4.232.714.226 Angaben seit dem 17. Dezember 2026: Fahrpläne, Verspätungen, Ausfälle, Aufzüge und Leihräder.">
            {#if stand && messung}
              <b class="zaehler"><Zaehler wert={messung.wert} rate={messung.rate} zeit={messung.zeit} takt={TAKT} /></b>
              Angaben{stand.seit ? ` seit dem ${stand.seit}` : ""}: Fahrpläne, Verspätungen, Ausfälle, Aufzüge und Leihräder.
            {:else if fehlt}
              Wie viel gesammelt ist, lässt sich gerade nicht laden.
            {/if}
          </Platz>
        </p>
      </section>
      <section>
        <h2>Woher die Daten kommen</h2>
        <p>
          Fahrpläne und Verspätungen: DELFI <span class="ganz">(Lizenz CC BY 4.0)</span><br>
          Gründe für Verspätungen: Deutsche Bahn<br>
          Bahnsteige: DB InfraGO (OpenStation)<br>
          Gleise auf der Karte: © OpenStreetMap-Mitwirkende <span class="ganz">(Lizenz ODbL)</span><br>
          Ländergrenzen: © GeoBasis-DE / BKG
        </p>
      </section>
      <section>
        <h2>Offen für alle</h2>
        {#if fremd}
          <p>Betrieben mit <Verweis href="https://github.com/oepnvnet/server" target="_blank" rel="noopener">oepnv.net</Verweis>.</p>
        {/if}
        <p>oepnv.net ist freie Software. Jeder darf den Code lesen, prüfen und selbst betreiben <span class="ganz">(Lizenz AGPL-3.0).</span></p>
        <p><Verweis href="/api">Daten für eigene Programme</Verweis></p>
        <p><Verweis href={code} target="_blank" rel="noopener">Code auf GitHub</Verweis></p>
        <p class="sozial">
          {#each SOZIAL as s (s.symbol)}
            <a href={s.href} target="_blank" rel="me noopener"><Symbol name={s.symbol} titel={s.name} /></a>
          {/each}
        </p>
      </section>
    </div>
  </div>
</footer>

<style>
  /* Der Fuß hat einen eigenen, leicht abgesetzten Grund über die ganze Breite; die Ringe der Linie füllt er auch */
  .fuss { --fuss-grund: color-mix(in srgb, var(--flaeche) 60%, var(--grund)); --linie-grund: var(--fuss-grund); background: var(--fuss-grund); }
  .innen { max-width: 1180px; margin: 0 auto; padding: var(--a-6) var(--a-5) var(--a-7); }

  /* Die Spalten stehen unter den Halten: dasselbe Raster, rechts die Breite der Uhr */
  .spalten { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); margin: var(--a-4) 63px 0 0;
    font-size: var(--t-klein); line-height: 1.6; color: var(--tinte-2); }
  .spalten section { padding-right: var(--a-6); }
  .spalten h2 { font-size: var(--t-klein); line-height: 1.6; font-weight: 600; letter-spacing: 0; color: var(--tinte); margin-bottom: var(--a-1); }
  .spalten p + p { margin-top: var(--a-2); }
  .zaehler { color: var(--tinte); font-weight: 600; }
  /* Ein Lizenzname bricht nicht in der Mitte um */
  .ganz { white-space: nowrap; }

  /* Zwei Zeichen als Verweise: 44 Pixel zum Tippen, wie die übrigen Verweise des Fußes leise und beim Zeigen dunkel */
  .sozial { display: flex; gap: 0; margin-left: -12px; }
  .sozial a { width: var(--h); height: var(--h); display: grid; place-items: center; border-radius: 50%; color: var(--tinte-2); transition: color .12s; }
  .sozial a:hover { color: var(--tinte); }
  .sozial a:focus-visible { outline: 2px solid var(--tinte); outline-offset: -2px; }

  @media (max-width: 860px) {
    .innen { padding: var(--a-5) var(--a-4) var(--a-6); }
    .spalten { grid-template-columns: minmax(0, 1fr); gap: var(--a-5); margin-right: 0; }
    .spalten section { padding-right: 0; }
  }
</style>
