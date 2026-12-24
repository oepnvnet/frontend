<script lang="ts">
  import { lageDazu } from "./reiseorte.ts";
  import type { Reiseort } from "../../lib/antworten.ts";

  interface Props {
    von: Reiseort;
    nach: Reiseort;
  }

  /**
   * Von wo nach wo gerechnet wurde, wie der Server die Orte gefunden hat: „Frankfurt(Oder), Bahnhof (Brandenburg) →
   * Mannheim Hauptbahnhof“. Das Land steht dabei, wenn der Ort anders heißt als die Eingabe.
   */
  let { von, nach }: Props = $props();
</script>

{#snippet ort(o: Reiseort)}<b>{o.name}</b>{#await lageDazu(o) then dazu}{#if dazu}{" "}({dazu}){/if}{/await}{/snippet}

<p class="orte">{@render ort(von)} → {@render ort(nach)}</p>

<style>
  .orte { color: var(--tinte-2); }
  .orte b { font-weight: 600; color: var(--tinte); }
</style>
