<script lang="ts">
  import { Planmarke, Wahl } from "@oepnvnet/style";
  import Abfahrt from "./Abfahrt.svelte";
  import { GRUPPEN_STUFE, gruppe, gruppen } from "./rangliste.ts";
  import type { Tagesart } from "../../lib/antworten.ts";
  import type { Abfahrt as Abfahrtszeile } from "./abfahrten.ts";

  interface Props {
    zeilen: Abfahrtszeile[];
    tage: number;
    beste?: string[];
    tagesart?: Tagesart;
    fahrtHref?: (tag: string, ab: string) => string;
  }

  /**
   * Die Abfahrten als Rangliste: „Verlässlichste zuerst“ in Gruppen mit einer Überschrift, oder „Nach Abfahrt“ ohne
   * Gruppen. Über den Marken steht ihre Strecke vom Plan bis +50 min. Eine Zeile öffnet ihren Tagestreifen.
   * zeilen: aus abfahrten(). tage: Zahl der Tage. beste: Schlüssel der empfohlenen Abfahrten. tagesart: werktag, samstag,
   * sonntag oder alle. fahrtHref(tag, ab): eine Abfahrt an einem Tag im Einzelnen.
   */
  let { zeilen, tage, beste = [], tagesart = "alle", fahrtHref }: Props = $props();

  const ORDNUNG = [{ wert: "verlaesslich", name: "Verlässlichste zuerst" }, { wert: "abfahrt", name: "Nach Abfahrt" }];
  let ordnung = $state("verlaesslich");
  let offen = $state("");
  const bloecke = $derived(ordnung === "abfahrt" ? [{ art: "abfahrt", titel: "", zeilen }] : gruppen(zeilen, tage, tagesart));
</script>

<div class="abfahrten">
  <Wahl optionen={ORDNUNG} bind:wert={ordnung} name="Reihenfolge" />
  {#each bloecke as b (b.art)}
    <section class="gruppe" aria-label={b.titel || "Alle Abfahrten nach der Uhr"}>
      <div class="kopf">
        {#if b.titel}<h3>{b.titel}</h3>{/if}
        <Planmarke achse />
      </div>
      {#each b.zeilen as z (z.schluessel)}
        <Abfahrt {z} {tagesart} {fahrtHref} stufe={GRUPPEN_STUFE[gruppe(z)]} empfohlen={beste.includes(z.schluessel)}
          offen={offen === z.schluessel} onumschalten={() => (offen = offen === z.schluessel ? "" : z.schluessel)} />
      {/each}
    </section>
  {/each}
</div>

<style>
  .abfahrten { container: abfahrten / inline-size; display: grid; gap: var(--a-5); }
  .abfahrten > :global(:first-child) { justify-self: start; }
  /* Überschrift links, die Strecke der Marken rechts über ihrer Spalte */
  .kopf { display: grid; grid-template-columns: minmax(0, 1fr) 240px 20px; gap: var(--a-2) var(--a-4); align-items: end; padding-bottom: var(--a-2); border-bottom: 1px solid var(--linie); }
  .kopf :global(.planmarke) { grid-column: 2; }
  h3 { font-size: var(--t-klein); font-weight: 600; line-height: 1.3; color: var(--tinte-2); letter-spacing: 0; }
  @container abfahrten (max-width: 599px) {
    .kopf { grid-template-columns: 48px minmax(0, 1fr) 20px; gap: var(--a-2) var(--a-3); }
    h3 { grid-column: 1 / -1; }
    .kopf :global(.planmarke) { grid-column: 2 / 4; }
  }
</style>
