<script>
  import { Linie, Symbol, Verweis, Zaehler } from "@oepnvnet/style";
  import { aufzeichnung } from "./aufzeichnung.js";
  import Bahnhofsuhr from "./Bahnhofsuhr.svelte";
  import { hole } from "./daten.js";
  import { weg } from "./weg.svelte.js";
  import { zahl } from "./zeit.js";

  /**
   * Der Fuß jeder Seite: die Seiten als Halte einer Linie bis zur Bahnhofsuhr (Linie aus @oepnvnet/style), darunter drei
   * Spalten: die Aufzeichnung mit ihrem Zähler, der mit der Rate des Servers weiterläuft, woher die Daten kommen, und der
   * Quellcode mit oepnv.net auf Bluesky und Instagram. „Betrieben mit oepnv.net“ und der Verweis auf den Quellcode der
   * laufenden Fassung sind Pflicht aus der Lizenz des Servers (NOTICE dort) und bleiben sichtbar. Die Adresse des
   * Quellcodes setzt der Server in index.html (meta name="quellcode").
   */
  const HALTE = [
    { wert: "ueberblick", name: "Überblick", href: "/" },
    { wert: "verbindung", name: "Reise", href: "/verbindung" },
    { wert: "zahlen", name: "Zahlen", href: "/zahlen" },
  ];
  const PROJEKTE = [["Server", "server"], ["Oberfläche", "frontend"], ["Bausteine", "style"]];
  const SOZIAL = [
    { symbol: "bluesky", name: "oepnv.net auf Bluesky", href: "https://bsky.app/profile/oepnv.net" },
    { symbol: "instagram", name: "oepnv.net auf Instagram", href: "https://www.instagram.com/oepnvnet" },
  ];

  const gesetzt = document.querySelector('meta[name="quellcode"]')?.content ?? "";
  const quellcode = /^https?:\/\//.test(gesetzt) ? gesetzt : "https://github.com/oepnvnet/server";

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
        <h2>Aufzeichnung</h2>
        {#if stand}
          <p>
            <b class="zaehler"><Zaehler wert={antwort.zeilen_gesamt} rate={Math.max(0, antwort.zeilen_je_s ?? 0)} zeit={empfangen - Math.max(0, antwort.alter_s ?? 0) * 1000} /></b>
            Datenpunkte{stand.seit ? ` seit dem ${stand.seit}` : ""}.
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
  .projekte { display: flex; flex-wrap: wrap; gap: var(--a-1) var(--a-4); }
  .zaehler { color: var(--tinte); font-weight: 600; }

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
