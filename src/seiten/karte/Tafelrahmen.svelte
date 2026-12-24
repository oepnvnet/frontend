<script lang="ts">
  import { Rundknopf } from "@oepnvnet/style";
  import type { Snippet } from "svelte";
  import type { HTMLAttributes } from "svelte/elements";

  interface Props extends HTMLAttributes<HTMLElement> {
    name: string;
    marke?: Snippet;
    titel: Snippet;
    unter?: Snippet;
    children?: Snippet;
    fuss?: Snippet;
    onschliessen: () => void;
  }

  /**
   * Der Rahmen jeder Tafel neben der Karte: oben Marke, Titel, eine Zeile darunter und Schließen, dann der Inhalt, unten
   * Verweise. name: für Vorleser. Rechts über die ganze Höhe, auf schmalen Schirmen unten (das legt Karte.svelte fest).
   */
  let { name, marke, titel, unter, children, fuss, onschliessen, ...rest }: Props = $props();
</script>

<section class="tafel" aria-label={name} {...rest}>
  <header class:ohne-marke={!marke}>
    {#if marke}<span class="marke">{@render marke()}</span>{/if}
    <div class="titel">
      <h2>{@render titel()}</h2>
      {@render unter?.()}
    </div>
    <Rundknopf symbol="zu" titel="Schließen" onclick={onschliessen} />
  </header>
  {@render children?.()}
  {#if fuss}<footer>{@render fuss()}</footer>{/if}
</section>

<style>
  .tafel { display: flex; flex-direction: column; gap: var(--a-4); padding: var(--a-4) var(--a-4) var(--a-5) var(--a-5); background: var(--grund); color: var(--tinte); overflow-y: auto; overscroll-behavior: contain; }
  header { display: grid; grid-template-columns: 22px minmax(0, 1fr) auto; align-items: start; gap: var(--a-2); }
  header.ohne-marke { grid-template-columns: minmax(0, 1fr) auto; }
  /* Die Marke mittig auf der ersten Zeile des Titels und über der Linie der Halte */
  .marke { display: grid; place-items: center; height: calc(var(--t-abschnitt) * 1.3); margin-top: 6px; }
  .titel { padding-top: 6px; min-width: 0; }
  h2 { font-size: var(--t-abschnitt); line-height: 1.3; font-weight: 600; letter-spacing: -.01em; text-wrap: balance; overflow-wrap: anywhere; }
  .titel :global(p) { margin-top: 2px; color: var(--tinte-2); }
  footer { display: flex; flex-direction: column; gap: var(--a-2); margin-top: auto; padding-top: var(--a-2); }
  footer :global(p) { font-size: var(--t-klein); color: var(--tinte-2); }
  @media (max-width: 760px) { .tafel { padding-left: var(--a-4); } }
  .tafel :global(a) { color: var(--tinte); font-weight: 500; text-underline-offset: 4px; }
  /* Alles in der Tafel, was wie ein Verweis aussieht und auf der Karte etwas tut */
  .tafel :global(.verweis) { align-self: flex-start; min-height: var(--h); padding: 0; border: 0; background: none; color: var(--tinte); font-weight: 500; text-align: left; text-decoration: underline; text-underline-offset: 4px; cursor: pointer; }
  footer :global(.verweis) { min-height: 0; }
</style>
