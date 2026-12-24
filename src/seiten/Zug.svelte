<script lang="ts">
  import { Leer, Rangliste, Symbol, Verlauf, ZehnPunkte, Zurueck } from "@oepnvnet/style";
  import Laden from "../lib/Laden.svelte";
  import SoGerechnet from "../lib/SoGerechnet.svelte";
  import { holeEinmal } from "../lib/daten.ts";
  import { geh, pfad, weg } from "../lib/weg.svelte.ts";
  import { zugGesagt } from "../lib/zuege.ts";
  import { zugAuswerten, zugfrage } from "./zug/zug.ts";

  /**
   * Ein Zug (Linie und Nummer der Fahrt) über die letzten vier Wochen: wie pünktlich, an welchen Halten er am meisten
   * verliert. Jeder Halt führt zu seiner Seite. Vergangene Tage ändern sich nicht; die Antwort gilt für die Sitzung.
   */
  const name = $derived(weg.teile[0]);
  const frage = $derived.by(() => { const n = name; return async () => {
    // Die Ausfälle je Tag kommen extra; fehlen sie, steht die Seite trotzdem
    const [d, je] = await Promise.all([holeEinmal("/erkunden/abfrage", zugfrage(n)), holeEinmal(`/zug?${new URLSearchParams({ name: n })}`).catch(() => null)]);
    return zugAuswerten(d, n, je);
  }; });

  $effect(() => { document.title = `${zugGesagt(name)}: Pünktlichkeit der letzten vier Wochen | oepnv.net`; });
</script>

<div class="zug">
  <Zurueck href="/">Deutschland</Zurueck>
  <Laden {frage} zeilen={4}>
    {#snippet children(z)}
      {#if z.leer}
        <Leer titel="Für {zugGesagt(name)} wurden in den letzten vier Wochen keine tatsächlichen Zeiten gemeldet.">Such den Zug oben und wähl ihn aus der Liste.</Leer>
      {:else}
        <div class="lauf">
          <h1>{z.kopf.vorne}<span class={z.kopf.stufe}>{z.kopf.zahl}</span>{z.kopf.hinten}</h1>
          <ZehnPunkte von={z.kopf.von} />
          <p class="lesen">{#if z.richtung}Richtung {z.richtung}.{" "}{/if}{#each z.satz as [t, fett]}{#if fett}<b>{t}</b>{:else}{t}{/if}{/each}</p>
          {#each z.ausfaelle as t}<p class="ausfall"><Symbol name="ausfall" />{t}</p>{/each}
          {#if z.reihe.length > 1}
            <h2>Tag für Tag</h2>
            <Verlauf werte={z.reihe} />
          {/if}
          {#if z.halte.length > 1}
            <h2>Wo er pünktlich ist und wo nicht</h2>
            <Rangliste orte={z.halte} menge="Halte" onwahl={(o) => geh(pfad("ort", o.name))} />
          {/if}
        </div>
        <SoGerechnet>
          <p>Pünktlich heißt: höchstens 5 Minuten später als im Fahrplan. Gezählt sind Halte der letzten vier Wochen, für die die tatsächliche Zeit gemeldet wurde.</p>
        </SoGerechnet>
      {/if}
    {/snippet}
  </Laden>
</div>

<style>
  .zug { max-width: 860px; }
  .zug > :global(:first-child) { margin: 0 0 var(--a-3) -4px; }
  h1 { max-width: 17em; }
  .ausfall { display: flex; align-items: flex-start; gap: var(--a-2); font-weight: 600; line-height: 24px; color: var(--schlecht); }
  .ausfall :global(.symbol) { margin-top: 2px; }
  .lauf :global(h2) { font-size: var(--t-abschnitt); line-height: 1.3; letter-spacing: -.01em; }
</style>
