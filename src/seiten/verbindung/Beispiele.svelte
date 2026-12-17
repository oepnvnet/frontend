<script>
  import { ZehnPunkte } from "@oepnvnet/style";
  import Laden from "../../lib/Laden.svelte";
  import { holeEinmal } from "../../lib/daten.js";
  import { pfad } from "../../lib/weg.svelte.js";
  import { vonZehn } from "../../lib/zeit.js";
  import { abfahrten } from "./abfahrten.js";
  import { leseFrage, serverFrage } from "./frage.js";
  import { holeReisezeiten } from "./rechnung.js";
  import { antwortSatz } from "./saetze.js";

  /**
   * Bevor jemand fragt: drei Strecken mit ihrer echten Antwort, werktags von 6 bis 9 Uhr. Die Strecken hat der Server
   * schon gerechnet, die Antwort kommt aus seinem Zwischenspeicher. Ein Tipp öffnet die ganze Antwort.
   */
  const STRECKEN = [
    { von: "Köln Hbf", nach: "Koblenz Hbf" },
    { von: "Hamburg Hbf", nach: "Berlin Hbf" },
    { von: "Bad Salzdetfurth Ortberg", nach: "Hildesheim Hbf" },
  ];

  const frageFuer = (s) => async () => {
    const f = leseFrage(s);
    // Je Sitzung einmal: holeEinmal merkt sich die Antwort jeder Seite der Rechnung
    const antwort = await holeReisezeiten(serverFrage(f), { holen: (a, frage, opt) => holeEinmal(a, frage, opt) });
    const zeilen = abfahrten(antwort);
    const satz = antwortSatz(zeilen, antwort, f);
    const beste = zeilen.find((z) => z.schluessel === satz.beste);
    return { satz, beste };
  };
</script>

<section class="beispiele">
  <h2>Zum Beispiel</h2>
  {#each STRECKEN as s (s.von + s.nach)}
    <a class="strecke" href={pfad("verbindung", { von: s.von, nach: s.nach })}>
      <b>{s.von} → {s.nach}</b>
      <Laden frage={frageFuer(s)} zeilen={1}>
        {#snippet children({ satz, beste })}
          <span class="antwort">
            {#if beste}<ZehnPunkte von={vonZehn(beste.anteil * 100)} groesse={12} />{/if}
            <span>{#each satz.teile as [text, stufe]}{#if stufe}<span class={stufe}>{text}</span>{:else}{text}{/if}{/each}</span>
          </span>
        {/snippet}
      </Laden>
    </a>
  {/each}
</section>

<style>
  .beispiele { display: grid; gap: var(--a-2); max-width: 720px; }
  h2 { font-size: var(--t-abschnitt); line-height: 1.3; letter-spacing: -.01em; margin-bottom: var(--a-2); }
  /* Jede Strecke eine Zeile zum Tippen: der Name, darunter die Antwort; sie hat ihre Höhe, bevor sie da ist */
  .strecke { display: grid; gap: var(--a-1); min-height: 88px; padding: var(--a-3) var(--a-4); margin: 0 calc(-1 * var(--a-4));
    border-radius: var(--r-ebene); color: inherit; text-decoration: none; transition: background .12s; }
  .strecke:hover { background: var(--flaeche); }
  .strecke:focus-visible { outline: 2px solid var(--tinte); outline-offset: -2px; }
  .antwort { display: flex; gap: var(--a-3); align-items: baseline; color: var(--tinte-2); line-height: 1.5; }
  .antwort :global(.zehn) { flex: none; }
</style>
