<script lang="ts">
  import { Symbol } from "@oepnvnet/style";
  import type { Snippet } from "svelte";

  interface Props {
    children?: Snippet;
    titel?: string;
  }

  /**
   * „So wurde gerechnet“ am Ende einer Seite: zu, bis jemand es öffnet. Darin stehen Methode, Grundlage und
   * Werkzeuge (CSV, SQL), damit die Seite selbst nur sagt, was los ist. children: der Inhalt.
   */
  let { children, titel = "So wurde gerechnet" }: Props = $props();
</script>

<details class="gerechnet">
  <summary><span class="pfeil"><Symbol name="weiter" groesse="klein" /></span>{titel}</summary>
  <div class="inhalt">{@render children?.()}</div>
</details>

<style>
  .gerechnet { margin-top: var(--a-7); max-width: 720px; }
  summary { display: inline-flex; align-items: center; gap: var(--a-2); min-height: var(--h); margin-left: -2px; cursor: pointer; list-style: none;
    font-size: var(--t-klein); font-weight: 500; color: var(--tinte-2); }
  summary::-webkit-details-marker { display: none; }
  summary:hover { color: var(--tinte); }
  summary:focus-visible { outline: 2px solid var(--fokus); outline-offset: 2px; border-radius: 4px; }
  .pfeil { display: grid; transition: rotate .12s; }
  details[open] .pfeil { rotate: 90deg; }
  .inhalt { display: grid; gap: var(--a-3); padding: var(--a-2) 0 0; font-size: var(--t-klein); line-height: 1.55; color: var(--tinte-2); }
  .inhalt :global(b) { color: var(--tinte); font-weight: 600; }
  @media (prefers-reduced-motion: reduce) { .pfeil { transition: none; } }
</style>
