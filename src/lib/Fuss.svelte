<script>
  import { Linie, Symbol, Verweis, Zaehler } from "@oepnvnet/style";
  import { aufzeichnung, fremdBetrieben } from "./aufzeichnung.js";
  import Bahnhofsuhr from "./Bahnhofsuhr.svelte";
  import { hole } from "./daten.js";
  import { weg } from "./weg.svelte.js";
  import { zahl } from "./zeit.js";

  /**
   * Der Fuß jeder Seite: die Seiten als Halte einer Linie bis zur Bahnhofsuhr (Linie aus @oepnvnet/style), darunter drei
   * Spalten: was gesammelt ist, mit dem Zähler, der mit der Rate des Servers weiterläuft, woher die Daten kommen (mit den
   * Lizenzen, die die Quellen verlangen), und dass der Code offen ist, mit oepnv.net auf Bluesky und Instagram.
   * Der Verweis auf den Code der laufenden Version ist Pflicht aus der AGPL (Abschnitt 13) und bleibt sichtbar; die
   * Adresse setzt der Server in index.html (meta name="quellcode"). „Betrieben mit oepnv.net“ verlangt die NOTICE des
   * Servers von allen, die die Software für andere betreiben; auf oepnv.net selbst sagt der Satz darunter dasselbe.
   */
  const HALTE = [
    { wert: "ueberblick", name: "Überblick", href: "/" },
    { wert: "verbindung", name: "Reise", href: "/verbindung" },
    { wert: "zahlen", name: "Zahlen", href: "/zahlen" },
  ];
  const SOZIAL = [
    { symbol: "bluesky", name: "oepnv.net auf Bluesky", href: "https://bsky.app/profile/oepnv.net" },
    { symbol: "instagram", name: "oepnv.net auf Instagram", href: "https://www.instagram.com/oepnvnet" },
  ];

  const gesetzt = document.querySelector('meta[name="quellcode"]')?.content ?? "";
  const quellcode = /^https?:\/\//.test(gesetzt) ? gesetzt : "https://github.com/oepnvnet/server";
  // Läuft die Seite nicht auf oepnv.net, betreibt sie jemand anderes mit dieser Software
  const fremd = fremdBetrieben(location.hostname);

  // Ein Ort gehört zum Überblick
  const aktuell = $derived(weg.seite === "ort" ? "ueberblick" : weg.seite);

  // Stand der Aufzeichnung: einmal geholt, danach zählt der Zähler selbst mit der Rate weiter
  let antwort = $state(null);
  let empfangen = $state(0);
  let fehlt = $state(false);
  const stand = $derived(aufzeichnung(antwort, 0));

  $effect(() => {
    hole("/start/zahlen").then((d) => { antwort = d; empfangen = Date.now(); }, () => { fehlt = true; });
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
        {#if stand}
          <p>
            <b class="zaehler"><Zaehler wert={antwort.zeilen_gesamt} rate={Math.max(0, antwort.zeilen_je_s ?? 0)} zeit={empfangen - Math.max(0, antwort.alter_s ?? 0) * 1000} /></b>
            Angaben{stand.seit ? ` seit dem ${stand.seit}` : ""}: Fahrpläne, Verspätungen, Ausfälle, Aufzüge und Leihräder.
            {#if stand.jeSekunde > 0}Jede Sekunde kommen gerade {zahl(stand.jeSekunde)} dazu.{/if}
          </p>
          {#if stand.halte > 0}
            <p>Darunter sind {zahl(stand.halte)} Halte von Bussen und Bahnen.</p>
          {/if}
        {:else if fehlt}
          <p>Wie viel gesammelt ist, lässt sich gerade nicht laden.</p>
        {/if}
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
        <p><Verweis href={quellcode} target="_blank" rel="noopener">Code ansehen</Verweis></p>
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
