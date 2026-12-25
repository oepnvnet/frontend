<script lang="ts">
  import { Verweis } from "@oepnvnet/style";
  import Laden from "../../lib/Laden.svelte";
  import Anschluesse from "./Anschluesse.svelte";
  import Bahnsteige from "./Bahnsteige.svelte";
  import { holeAnschluesse, holeZugang } from "./fragen.ts";
  import { feedAdresse } from "./linien.ts";
  import type { Holen } from "../../lib/daten.ts";

  interface Props {
    halt: string;
    tag: string;
    lies: Holen;
    da?: boolean;
  }

  /** Der Weg zum Gleis und die Anschlüsse an einem Bahnhof. halt: sein Name, tag, lies wie auf der Ortsseite. da (bind:): beides steht. */
  let { halt, tag, lies, da = $bindable(false) }: Props = $props();

  // Laden ruft die Frage erst nach einem Takt; jede Frage liest ihre Werte hier, damit eine Änderung neu lädt
  const frageZugang = $derived.by(() => { const l = lies, h = halt, t = tag; return () => holeZugang(l, h, t); });
  const frageAnschluss = $derived.by(() => { const l = lies, h = halt, t = tag; return () => holeAnschluesse(l, h, t); });
  let zugangDa = $state(false);
</script>

<svelte:head>
  <link rel="alternate" type="application/atom+xml" title="Aufzüge und Rolltreppen in {halt}" href={feedAdresse(halt)} />
</svelte:head>

<div class="bahnhof">
  <Laden frage={frageZugang} zeilen={6} bind:da={zugangDa}>
    {#snippet children(z)}
      {#if z.satz}
        <h2>{z.satz}</h2>
        <Bahnsteige zeilen={z.zeilen} />
        <!-- Den Feed finden Feedreader über den Verweis im Kopf der Seite; sichtbar steht nur, was jeder brauchen kann -->
        <p class="feed"><Verweis href="/aufzuege">Aufzüge in ganz Deutschland</Verweis></p>
      {/if}
    {/snippet}
  </Laden>
  <Laden frage={frageAnschluss} zeilen={6} wartet={!zugangDa} bind:da>
    {#snippet children(a)}
      {#if a.satz}
        <h2>{a.satz.vorne}<span class={a.satz.stufe}>{a.satz.zahl}</span>{a.satz.hinten}</h2>
        <p class="lesen">{#each a.text as [text, fett]}{#if fett}<b>{text}</b>{:else}{text}{/if}{/each}</p>
        {#if a.punkte.length}<Anschluesse punkte={a.punkte} von={a.von} bis={a.bis} />{/if}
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
