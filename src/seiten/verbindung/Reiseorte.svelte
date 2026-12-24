<script lang="ts">
  import { Verweis } from "@oepnvnet/style";
  import { auchMoeglich, lageDazu } from "./reiseorte.ts";
  import type { Reiseort } from "../../lib/antworten.ts";

  interface Props {
    von: Reiseort;
    nach: Reiseort;
    zu: (rolle: "von" | "nach", name: string) => string;
  }

  /**
   * Von wo nach wo gerechnet wurde, wie der Server die Orte gefunden hat: „Frankfurt(Oder), Bahnhof (Brandenburg) →
   * Mannheim Hauptbahnhof“. Wo der Ort liegt, steht dabei, wenn er anders heißt als die Eingabe. Heißen mehrere Städte so,
   * führt darunter ein Verweis zu jeder anderen; zu(rolle, name) baut seine Adresse.
   */
  let { von, nach, zu }: Props = $props();

  const andere = $derived([...auchMoeglich(von).map((a) => ({ ...a, rolle: "von" as const })), ...auchMoeglich(nach).map((a) => ({ ...a, rolle: "nach" as const }))]);
</script>

{#snippet ort(o: Reiseort)}<b>{o.name}</b>{#await lageDazu(o) then dazu}{#if dazu}{" "}({dazu}){/if}{/await}{/snippet}

<p class="orte">{@render ort(von)} → {@render ort(nach)}</p>
{#if andere.length}
  <p class="orte auch">Meinst du {#each andere as a, i (a.rolle + a.name)}{i ? (i === andere.length - 1 ? " oder " : ", ") : ""}<Verweis href={zu(a.rolle, a.name)}>{a.stadt}</Verweis>{/each}?</p>
{/if}

<style>
  .orte { color: var(--tinte-2); }
  .orte b { font-weight: 600; color: var(--tinte); }
</style>
