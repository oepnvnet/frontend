<script lang="ts">
  import type { Snippet } from "svelte";

  interface Props {
    laengster: string;
    children?: Snippet;
  }

  /**
   * Ein Satz, der mit anderen Daten länger oder kürzer ist, nimmt immer den Platz seiner längsten Fassung ein: so springt
   * nichts darunter, wenn er sich ändert. Gehört in eine Überschrift oder einen Absatz.
   * laengster: der längste Text, der dort stehen kann. Er bestimmt nur die Höhe; niemand sieht oder hört ihn.
   * Ohne Inhalt hält es nur den Platz frei.
   */
  let { laengster, children }: Props = $props();
</script>

<span class="platz" data-laengster={laengster}><span>{@render children?.()}</span></span>

<style>
  .platz { display: grid; }
  .platz > span, .platz::after { grid-area: 1 / 1; min-width: 0; }
  .platz::after { content: attr(data-laengster) / ""; visibility: hidden; }
</style>
