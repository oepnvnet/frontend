<script lang="ts">
  import { Symbol } from "@oepnvnet/style";
  import Tafelrahmen from "./Tafelrahmen.svelte";
  import { hole, holeEinmal } from "../../lib/daten.ts";
  import { pfad } from "../../lib/weg.svelte.ts";
  import { abfahrten, aufzugSatz } from "./worte.ts";
  import type { HTMLAttributes } from "svelte/elements";
  import type { Aufzug, Tafel } from "../../lib/antworten.ts";

  interface Props extends HTMLAttributes<HTMLElement> {
    halt: string;
    jetzt: number;
    mitAufzuegen?: boolean;
    onfahrt?: (id: string) => void;
    onlinie?: (linieSeite: string) => void;
    onschliessen: () => void;
  }

  /**
   * Der gewählte Halt: was als Nächstes abfährt, mit Verspätung und Gleis, und welche Aufzüge dort nicht gehen. Ein Tipp auf
   * die Linie zeigt sie ganz, einer auf das Ziel die Fahrt. Die Tafel holt sich alle 30 Sekunden neu.
   * halt: der Name, wie Karte und Ortsseite ihn kennen. mitAufzuegen: ob der Server /karte/aufzuege hat.
   */
  let { halt, jetzt, mitAufzuegen = false, onfahrt, onlinie, onschliessen, ...rest }: Props = $props();

  const TAKT = 30_000, ZEILEN = 8;
  let tafel = $state.raw<Tafel | null>(null);
  let fehler = $state("");
  let anlagen = $state.raw<Aufzug[]>([]);
  let alle = $state(false);

  $effect(() => {
    const name = halt, ab = new AbortController();
    tafel = null; fehler = ""; alle = false; anlagen = [];
    const lade = async () => {
      if (document.hidden) return;
      try {
        tafel = await hole(`/karte/tafel?${new URLSearchParams({ bahnhof: name })}`, undefined, { signal: ab.signal });
        fehler = "";
      } catch (e) {
        if ((e as Error).name !== "AbortError") fehler = (e as Error).message;
      }
    };
    lade();
    const uhr = setInterval(lade, TAKT);
    document.addEventListener("visibilitychange", lade);
    if (mitAufzuegen) holeEinmal("/karte/aufzuege").then((d) => { if (!ab.signal.aborted) anlagen = d.anlagen.filter((a) => a.halte.includes(name)); }, () => {});
    return () => { ab.abort(); clearInterval(uhr); document.removeEventListener("visibilitychange", lade); };
  });

  const zeilen = $derived(abfahrten(tafel?.zeilen ?? [], jetzt));
  const gezeigt = $derived(alle ? zeilen : zeilen.slice(0, ZEILEN));
</script>

<Tafelrahmen name="Gewählter Halt" {onschliessen} {...rest}>
  {#snippet titel()}{halt}{/snippet}

  {#each anlagen as a}
    <p class="aufzug"><Symbol name={a.typ === "Rolltreppe" ? "rolltreppe" : "aufzug"} />{aufzugSatz(a)}</p>
  {/each}

  {#if tafel}
    {#if fehler}<p class="leise">Die Abfahrten sind von vorhin, neue laden gerade nicht.</p>{/if}
    {#if zeilen.length}
      <ol>
        {#each gezeigt as z (z.schluessel)}
          <li class:aus={z.aus}>
            <span class="zeit">{z.plan}{#if z.erwartet}<span class="neu {z.stufe}">{z.erwartet}</span>{/if}</span>
            {#if onlinie && z.linieSeite}<button class="linie" title="Ganze Linie zeigen" onclick={() => onlinie(z.linieSeite!)}>{z.linie}</button>
            {:else}<span class="linie">{z.linie}</span>{/if}
            {#snippet ziel()}<span class="name">{z.ziel}</span>{#if z.aus}<span class="ausfall"><Symbol name="ausfall" />{z.hinweis}</span>{:else if z.hinweis}<span class="hinweis" class:zaeh={z.hinweis.includes("statt")}>{z.hinweis}</span>{/if}{/snippet}
            {#if onfahrt && z.fahrt && !z.aus}<button class="ziel" title="Diese Fahrt zeigen" onclick={() => onfahrt(z.fahrt!)}>{@render ziel()}</button>
            {:else}<span class="ziel">{@render ziel()}</span>{/if}
          </li>
        {/each}
      </ol>
      {#if zeilen.length > ZEILEN}<button class="verweis" onclick={() => (alle = !alle)}>{alle ? "Nur die nächsten Abfahrten" : "Mehr Abfahrten"}</button>{/if}
    {:else}
      <p class="leise">In der nächsten Zeit fährt hier nichts ab.</p>
    {/if}
  {:else if fehler}
    <p class="leise">{fehler}</p>
  {:else}
    <p class="leise">Die Abfahrten laden …</p>
  {/if}

  {#snippet fuss()}<a href={pfad("ort", halt)}>Wie pünktlich ist es hier sonst?</a>{/snippet}
</Tafelrahmen>

<style>
  .leise { color: var(--tinte-2); }
  .aufzug { display: flex; gap: var(--a-2); font-weight: 500; }
  ol { margin: 0; padding: 0; list-style: none; display: grid; grid-template-columns: auto auto minmax(0, 1fr); font-variant-numeric: tabular-nums; }
  li { grid-column: 1 / -1; display: grid; grid-template-columns: subgrid; column-gap: var(--a-1); align-items: start; min-height: var(--h); line-height: 22px; }
  .zeit { padding: 11px 0; display: flex; flex-direction: column; font-weight: 600; }
  .neu, .hinweis { font-size: var(--t-klein); line-height: 18px; font-weight: 600; }
  .hinweis { font-weight: 400; color: var(--tinte-2); }
  .hinweis.zaeh { font-weight: 600; }
  /* So groß wie das Ziel und mit dem Kreuz, wie auf der Tafel der Ortsseite: auch ohne Farbe nicht zu übersehen */
  .ausfall { display: flex; align-items: center; gap: var(--a-1); font-weight: 600; color: var(--schlecht); }
  .gut { color: var(--gut); } .zaeh { color: var(--zaeh); } .schlecht { color: var(--schlecht); }
  li button { border: 0; border-radius: 10px; background: none; color: inherit; text-align: left; cursor: pointer; }
  li button:hover { background: var(--flaeche); }
  li button:focus-visible { outline: 2px solid var(--fokus); outline-offset: -2px; }
  .linie { max-width: 92px; padding: 11px var(--a-2); font-weight: 600; overflow-wrap: anywhere; }
  .ziel { width: 100%; display: flex; flex-direction: column; padding: 11px var(--a-2); margin-right: calc(-1 * var(--a-2)); }
  .name { overflow-wrap: anywhere; }
  .aus .zeit, .aus .linie, .aus .name { text-decoration: line-through; text-decoration-thickness: 2px; color: var(--tinte-2); }
</style>
