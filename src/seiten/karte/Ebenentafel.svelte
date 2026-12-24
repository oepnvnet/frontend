<script lang="ts">
  import { Fahrzeuglegende, Schalter, Symbol, Wahl } from "@oepnvnet/style";
  import Tafelrahmen from "./Tafelrahmen.svelte";
  import { VERKEHR, type Verkehr } from "./adresse.ts";
  import { EBENEN, type Ebene } from "./ebenen.ts";
  import type { HTMLAttributes } from "svelte/elements";
  import type { Ebenenstand } from "./kartenbild.ts";

  interface Props extends HTMLAttributes<HTMLElement> {
    angebot: Ebene[];
    an: Ebene[];
    stand: Ebenenstand;
    verkehr: Verkehr;
    onverkehr: (verkehr: Verkehr) => void;
    onwechsel: (ebene: Ebene, an: boolean) => void;
    onschliessen: () => void;
  }

  /**
   * Was die Karte zeigt: ein Schalter je Ebene, mit dem Zeichen, das auf der Karte dafür steht. Auf schmalen Schirmen
   * stehen hier auch die Wahl der Fahrzeuge und was ihre Farben heißen; breit stehen beide über der Karte.
   */
  let { angebot, an, stand, verkehr, onverkehr, onwechsel, onschliessen, ...rest }: Props = $props();
</script>

<Tafelrahmen name="Was die Karte zeigt" {onschliessen} {...rest}>
  {#snippet titel()}Auf der Karte zeigen{/snippet}
  <div class="schmal">
    <Wahl name="Welche Fahrzeuge" optionen={VERKEHR} wert={verkehr} onwahl={onverkehr} />
    <Fahrzeuglegende class="legende" />
  </div>
  <ul>
    {#each EBENEN.filter((e) => angebot.includes(e.wert)) as e (e.wert)}
      <li>
        <Schalter an={an.includes(e.wert)} onwechsel={(ja) => onwechsel(e.wert, ja)}><span class="zeile"><Symbol name={e.symbol} />{e.name}</span></Schalter>
        {#if an.includes(e.wert) && stand.fehlt.includes(e.wert)}<p>Lädt gerade nicht. In einer Minute geht es von selbst weiter.</p>
        {:else if e.wert === "leihen" && an.includes(e.wert) && stand.zuWeit.includes(e.wert)}<p>Zoom näher heran, um sie zu sehen.</p>{/if}
      </li>
    {/each}
  </ul>
</Tafelrahmen>

<style>
  .schmal { display: none; }
  ul { margin: 0; padding: 0; list-style: none; }
  .zeile { display: inline-flex; align-items: center; gap: var(--a-2); margin-left: var(--a-1); }
  li p { margin: 0 0 var(--a-2) 58px; font-size: var(--t-klein); color: var(--tinte-2); }
  @media (max-width: 760px) {
    .schmal { display: grid; gap: var(--a-3); justify-items: start; }
    .schmal :global(.legende) { display: grid; grid-template-columns: auto auto; column-gap: var(--a-3); }
  }
</style>
