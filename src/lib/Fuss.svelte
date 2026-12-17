<script>
  import { Verweis } from "@oepnvnet/style";
  import { aufzeichnung } from "./aufzeichnung.js";
  import Bahnhofsuhr from "./Bahnhofsuhr.svelte";
  import { hole } from "./daten.js";
  import { weg } from "./weg.svelte.js";
  import { zahl } from "./zeit.js";

  /**
   * Der Fuß jeder Seite: die Seiten als Halte einer Linie, die an der Bahnhofsuhr endet. Am Halt der aktuellen
   * Seite steht die gelbe Scheibe hinter dem Ring, wie im Zeichen; sie fährt zu dem Halt, auf den man zeigt.
   * Darunter drei Spalten: die Aufzeichnung mit ihrem Zähler, der mit der Rate des Servers weiterläuft, woher die
   * Daten kommen, und der Quellcode. Dort stehen der Hinweis „Betrieben mit oepnv.net“ und der Verweis auf den
   * Quellcode der laufenden Fassung; beides ist Pflicht aus der Lizenz des Servers (NOTICE dort) und bleibt sichtbar.
   * Die Adresse des Quellcodes setzt der Server in index.html (meta name="quellcode").
   */
  const HALTE = [
    { seite: "ueberblick", name: "Überblick", href: "/" },
    { seite: "verbindung", name: "Reise", href: "/verbindung" },
    { seite: "zahlen", name: "Zahlen", href: "/zahlen" },
  ];
  const PROJEKTE = [["Server", "server"], ["Oberfläche", "frontend"], ["Bausteine", "style"]];

  const gesetzt = document.querySelector('meta[name="quellcode"]')?.content ?? "";
  const quellcode = /^https?:\/\//.test(gesetzt) ? gesetzt : "https://github.com/oepnvnet/server";

  // Ein Ort gehört zum Überblick; auf einer unbekannten Seite steht die Scheibe am ersten Halt
  const hier = $derived(Math.max(0, HALTE.findIndex((h) => h.seite === (weg.seite === "ort" ? "ueberblick" : weg.seite))));
  let gezeigt = $state(null);
  const steht = $derived(gezeigt ?? hier);

  // Stand der Aufzeichnung: einmal geholt, danach zählt die Seite jede Sekunde selbst weiter
  let antwort = $state(null);
  let fehlt = $state(false);
  let vergangen = $state(0);
  const stand = $derived(aufzeichnung(antwort, vergangen));

  $effect(() => {
    let takt;
    hole("/start/zahlen").then((d) => {
      antwort = d;
      const beginn = Date.now();
      takt = setInterval(() => { if (!document.hidden) vergangen = (Date.now() - beginn) / 1000; }, 1000);
    }, () => { fehlt = true; });
    return () => clearInterval(takt);
  });
</script>

<footer class="fuss">
  <div class="innen">
  <div class="linie">
    <nav class="halte" aria-label="Seiten im Fuß" style="--halt: {steht}" onpointerleave={() => (gezeigt = null)}>
      <span class="scheibe" aria-hidden="true"></span>
      {#each HALTE as h, i (h.seite)}
        <a href={h.href} aria-current={i === hier ? "page" : undefined}
          onpointerenter={() => (gezeigt = i)} onfocus={() => (gezeigt = i)} onblur={() => (gezeigt = null)}>
          <span class="ring"></span>{h.name}
        </a>
      {/each}
    </nav>
    <Bahnhofsuhr />
  </div>

  <div class="spalten">
    <section>
      <h2>Aufzeichnung</h2>
      {#if stand}
        <p>
          <b class="zaehler">{zahl(stand.eintraege)}</b> Datenpunkte{stand.seit ? ` seit dem ${stand.seit}` : ""}.
          {#if stand.jeSekunde > 0}Jede Sekunde kommen {zahl(stand.jeSekunde)} dazu.{/if}
        </p>
        {#if stand.fahrten > 0}
          <p>Der Fahrplan kennt {zahl(stand.fahrten)} Fahrten an {zahl(stand.halte)} Halten{stand.quellen > 0 ? `, Echtzeit kommt gerade aus ${stand.quellen} Quellen` : ""}.</p>
        {/if}
      {:else if fehlt}
        <p>Der Stand der Aufzeichnung ist gerade nicht abrufbar.</p>
      {/if}
    </section>
    <section>
      <h2>Daten</h2>
      <p>
        Fahrplan und Echtzeit: DELFI (CC BY 4.0)<br>
        Ursachen: DB (IRIS)<br>
        Bahnsteige: DB InfraGO (OpenStation)<br>
        Gleise: © OpenStreetMap (ODbL)<br>
        Ländergrenzen: © GeoBasis-DE / BKG
      </p>
    </section>
    <section>
      <h2>Quellcode</h2>
      <p>
        Betrieben mit <Verweis href="https://github.com/oepnvnet/server" target="_blank" rel="noopener">oepnv.net</Verweis>,
        freie Software unter AGPL-3.0.
        <Verweis href={quellcode} target="_blank" rel="noopener">Quellcode</Verweis> dieser Fassung.
      </p>
      <p class="projekte">
        {#each PROJEKTE as [name, ziel] (ziel)}
          <Verweis href="https://github.com/oepnvnet/{ziel}" target="_blank" rel="noopener">{name}</Verweis>
        {/each}
      </p>
    </section>
  </div>
  </div>
</footer>

<style>
  /* Der Fuß hat einen eigenen, leicht abgesetzten Grund über die ganze Breite */
  .fuss { --fuss-grund: color-mix(in srgb, var(--flaeche) 60%, var(--grund)); background: var(--fuss-grund); }
  .innen { max-width: 1180px; margin: 0 auto; padding: var(--a-6) var(--a-5) var(--a-7); }
  .linie { display: flex; align-items: flex-start; }

  /* Die Linie läuft durch die Mitte der Ringe bis an die Uhr */
  .halte { position: relative; flex: 1; min-width: 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); padding-top: 22px; }
  .halte::before { content: ""; position: absolute; left: 10px; right: 0; top: 30.5px; height: 3px; background: var(--tinte); }

  .halte a { position: relative; display: grid; justify-items: start; gap: var(--a-3); padding-bottom: var(--a-2);
    color: var(--tinte-2); font-weight: 500; text-decoration: none; transition: color .12s; }
  .halte a:hover, .halte a[aria-current] { color: var(--tinte); }
  .halte a[aria-current] { font-weight: 600; }
  .halte a:focus-visible { outline-offset: 6px; border-radius: 4px; }
  .ring { width: 20px; height: 20px; border-radius: 50%; border: 4px solid var(--tinte); background: var(--fuss-grund); position: relative; z-index: 1; }

  /* Die Scheibe ist so groß wie der Ring und sitzt wie im Zeichen ein Stück links unten dahinter, über der
     Beschriftung. Sie fährt um ganze Spalten weiter. */
  .scheibe { position: absolute; left: 0; top: 22px; width: calc(100% / 3); height: 20px; pointer-events: none;
    transform: translateX(calc(var(--halt) * 100%)); transition: transform .32s cubic-bezier(.3, 0, .2, 1); }
  .scheibe::before { content: ""; position: absolute; left: -6px; top: 6px; width: 20px; height: 20px; border-radius: 50%; background: var(--gelb); }

  .linie :global(.uhr) { margin-left: -1px; }

  /* Die Spalten stehen unter den Halten: dasselbe Raster, rechts die Breite der Uhr */
  .spalten { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); margin: var(--a-4) 63px 0 0;
    font-size: var(--t-klein); line-height: 1.6; color: var(--tinte-2); }
  .spalten section { padding-right: var(--a-6); }
  .spalten h2 { font-size: var(--t-klein); line-height: 1.6; font-weight: 600; letter-spacing: 0; color: var(--tinte); margin-bottom: var(--a-1); }
  .spalten p + p { margin-top: var(--a-2); }
  .projekte { display: flex; flex-wrap: wrap; gap: var(--a-1) var(--a-4); }
  .zaehler { color: var(--tinte); font-weight: 600; font-variant-numeric: tabular-nums; }

  @media (prefers-reduced-motion: reduce) { .scheibe { transition: none; } }
  @media (max-width: 860px) {
    .innen { padding: var(--a-5) var(--a-4) var(--a-6); }
    .spalten { grid-template-columns: minmax(0, 1fr); gap: var(--a-5); margin-right: 0; }
    .spalten section { padding-right: 0; }
  }
</style>
