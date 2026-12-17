<script>
  import { Leer, Rangliste, Verlauf, ZehnPunkte, Zurueck } from "@oepnvnet/style";
  import Laden from "../lib/Laden.svelte";
  import { holeEinmal } from "../lib/daten.js";
  import { geh, pfad, weg } from "../lib/weg.svelte.js";
  import { zugAuswerten, zugfrage } from "./zug/zug.js";

  /**
   * Ein Zug (Linie und Nummer der Fahrt) über die letzten vier Wochen: wie pünktlich, an welchen Halten er am meisten
   * verliert. Jeder Halt führt zu seiner Seite. Vergangene Tage ändern sich nicht; die Antwort gilt für die Sitzung.
   */
  const name = $derived(weg.teile[0]);
  const frage = $derived.by(() => { const n = name; return async () => zugAuswerten(await holeEinmal("/erkunden/abfrage", zugfrage(n)), n); });

  $effect(() => { document.title = `${name}: Pünktlichkeit der letzten vier Wochen | oepnv.net`; });
</script>

<div class="zug">
  <Zurueck href="/">Deutschland</Zurueck>
  <Laden {frage} zeilen={4}>
    {#snippet children(z)}
      {#if z.leer}
        <Leer titel="Für {name} gibt es in den letzten vier Wochen keine Halte mit Echtzeit.">Den Zug über die Suche oben wählen, so wie er dort steht.</Leer>
      {:else}
        <div class="lauf">
          <h1>{z.kopf.vorne}<span class={z.kopf.stufe}>{z.kopf.zahl}</span>{z.kopf.hinten}</h1>
          <ZehnPunkte von={z.kopf.von} />
          <p class="lesen">{#if z.richtung}Richtung {z.richtung}.{" "}{/if}{#each z.satz as [t, fett]}{#if fett}<b>{t}</b>{:else}{t}{/if}{/each}</p>
          {#if z.reihe.length > 1}
            <h2>Tag für Tag</h2>
            <Verlauf werte={z.reihe} />
          {/if}
          {#if z.halte.length > 1}
            <h2>Wo er pünktlich ist und wo nicht</h2>
            <Rangliste orte={z.halte} onwahl={(o) => geh(pfad("ort", o.name))} />
          {/if}
        </div>
      {/if}
    {/snippet}
  </Laden>
</div>

<style>
  .zug { max-width: 860px; }
  .zug > :global(:first-child) { margin: 0 0 var(--a-3) -4px; }
  h1 { max-width: 17em; }
  .lauf :global(h2) { font-size: var(--t-abschnitt); line-height: 1.3; letter-spacing: -.01em; }
</style>
