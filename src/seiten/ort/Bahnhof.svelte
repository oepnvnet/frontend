<script>
  import { Verweis } from "@oepnvnet/style";
  import Laden from "../../lib/Laden.svelte";
  import Anschluesse from "./Anschluesse.svelte";
  import Bahnsteige from "./Bahnsteige.svelte";
  import { holeAnschluesse, holeZugang } from "./fragen.js";
  import { feedAdresse } from "./linien.js";

  /** Der Weg zum Gleis und die Anschlüsse an einem Bahnhof. halt: sein Name, tag, lies wie auf der Ortsseite. */
  let { halt, tag, lies } = $props();

  // Laden ruft die Frage erst nach einem Takt; jede Frage liest ihre Werte hier, damit eine Änderung neu lädt
  const frageZugang = $derived.by(() => { const l = lies, h = halt, t = tag; return () => holeZugang(l, h, t); });
  const frageAnschluss = $derived.by(() => { const l = lies, h = halt, t = tag; return () => holeAnschluesse(l, h, t); });
</script>

<svelte:head>
  <link rel="alternate" type="application/atom+xml" title="Aufzüge und Rolltreppen in {halt}" href={feedAdresse(halt)} />
</svelte:head>

<div class="bahnhof">
  <Laden frage={frageZugang} zeilen={6}>
    {#snippet children(z)}
      {#if z.satz}
        <h2>{z.satz}</h2>
        <Bahnsteige zeilen={z.zeilen} />
        <p class="feed"><Verweis href={feedAdresse(halt)} target="_blank" rel="noopener">Meldungen als Feed</Verweis>{" "}<Verweis href="/aufzuege">Aufzüge in ganz Deutschland</Verweis></p>
      {:else if z.hinweis}
        <p class="lesen">{z.hinweis}</p>
      {/if}
    {/snippet}
  </Laden>
  <Laden frage={frageAnschluss} zeilen={6}>
    {#snippet children(a)}
      {#if a.satz}
        <h2>{a.satz.vorne}<span class={a.satz.stufe}>{a.satz.zahl}</span>{a.satz.hinten}</h2>
        <p class="lesen">{#each a.text as [text, fett]}{#if fett}<b>{text}</b>{:else}{text}{/if}{/each}</p>
        {#if a.punkte.length}<Anschluesse punkte={a.punkte} von={a.von} bis={a.bis} />{/if}
      {:else if a.hinweis}
        <p class="lesen">{a.hinweis}</p>
      {/if}
    {/snippet}
  </Laden>
</div>

<style>
  .bahnhof { display: grid; gap: var(--a-4); }
  .feed { display: flex; flex-wrap: wrap; gap: var(--a-2) var(--a-5); font-size: var(--t-klein); }
  .bahnhof :global(h2) { font-size: var(--t-abschnitt); line-height: 1.3; letter-spacing: -.01em; }
  .bahnhof :global(h2:not(:first-child)) { margin-top: var(--a-7); }
</style>
