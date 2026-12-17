<script>
  import { Verweis } from "@oepnvnet/style";
  import Bahnhofsuhr from "./Bahnhofsuhr.svelte";
  import { weg } from "./weg.svelte.js";

  /**
   * Der Fuß jeder Seite: die Seiten als Halte einer Linie, die an der Bahnhofsuhr endet. Am Halt der aktuellen
   * Seite steht die gelbe Scheibe hinter dem Ring, wie im Zeichen; sie fährt zu dem Halt, auf den man zeigt.
   * Darunter der Hinweis „Betrieben mit oepnv.net“ und der Verweis auf den Quellcode der laufenden Fassung:
   * beides ist Pflicht aus der Lizenz des Servers (NOTICE dort) und bleibt sichtbar.
   * Die Adresse des Quellcodes setzt der Server in index.html (meta name="quellcode").
   */
  const HALTE = [
    { seite: "ueberblick", name: "Überblick", href: "/" },
    { seite: "verbindung", name: "Reise", href: "/verbindung" },
    { seite: "zahlen", name: "Zahlen", href: "/zahlen" },
  ];

  const gesetzt = document.querySelector('meta[name="quellcode"]')?.content ?? "";
  const quellcode = /^https?:\/\//.test(gesetzt) ? gesetzt : "https://github.com/oepnvnet/server";

  // Ein Ort gehört zum Überblick; auf einer unbekannten Seite steht die Scheibe am ersten Halt
  const hier = $derived(Math.max(0, HALTE.findIndex((h) => h.seite === (weg.seite === "ort" ? "ueberblick" : weg.seite))));
  let gezeigt = $state(null);
  const steht = $derived(gezeigt ?? hier);
</script>

<footer class="fuss">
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
  <p class="klein">
    <span>Betrieben mit <Verweis href="https://github.com/oepnvnet/server" target="_blank" rel="noopener">oepnv.net</Verweis></span>
    <Verweis href={quellcode} target="_blank" rel="noopener">Quellcode</Verweis>
    <span>Ländergrenzen: © GeoBasis-DE / BKG</span>
  </p>
</footer>

<style>
  .fuss { margin-top: var(--a-8); }
  .linie { display: flex; align-items: flex-start; }

  /* Die Linie läuft durch die Mitte der Ringe bis an die Uhr */
  .halte { position: relative; flex: 1; min-width: 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); padding-top: 24px; }
  .halte::before { content: ""; position: absolute; left: 8px; right: 0; top: 30.5px; height: 3px; background: var(--tinte); }

  .halte a { position: relative; display: grid; justify-items: start; gap: var(--a-3); padding-bottom: var(--a-2);
    color: var(--tinte-2); font-weight: 500; text-decoration: none; transition: color .12s; }
  .halte a:hover, .halte a[aria-current] { color: var(--tinte); }
  .halte a[aria-current] { font-weight: 600; }
  .halte a:focus-visible { outline-offset: 6px; border-radius: 4px; }
  .ring { width: 16px; height: 16px; border-radius: 50%; border: 3px solid var(--tinte); background: var(--grund); position: relative; z-index: 1; }

  /* Die Scheibe sitzt links unten hinter dem Ring ihres Halts und fährt um ganze Spalten weiter */
  .scheibe { position: absolute; left: 0; top: 24px; width: calc(100% / 3); height: 16px; pointer-events: none;
    transform: translateX(calc(var(--halt) * 100%)); transition: transform .32s cubic-bezier(.3, 0, .2, 1); }
  .scheibe::before { content: ""; position: absolute; left: -12px; top: 2px; width: 28px; height: 28px; border-radius: 50%; background: var(--gelb); }

  .linie :global(.uhr) { margin-left: -1px; }

  .klein { display: flex; flex-wrap: wrap; gap: var(--a-1) var(--a-5); margin-top: var(--a-6); font-size: var(--t-klein); color: var(--tinte-2); }

  @media (prefers-reduced-motion: reduce) { .scheibe { transition: none; } }
  @media (max-width: 860px) { .klein { margin-top: var(--a-5); } }
</style>
