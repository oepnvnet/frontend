<script lang="ts">
  import { Symbol } from "@oepnvnet/style";
  import type { Bahnsteigzeile, Zustand } from "./zugang.ts";

  interface Props {
    zeilen: Bahnsteigzeile[];
  }

  /**
   * Je Bahnsteig eine Zeile: das Gleis, ein Kreis für den Aufzug und einer für die Rolltreppe in der Farbe
   * ihres Zustands, dahinter in Worten, was ausfiel; so ist jede Zeile gleich hoch. zeilen: aus bahnsteige() in zugang.ts.
   */
  let { zeilen }: Props = $props();

  const WORT = { gut: "lief durchgehend", zaeh: "zeitweise außer Betrieb", schlecht: "den ganzen Tag außer Betrieb", unbekannt: "Zustand unbekannt" };
  const titel = (typ: string, z: Zustand | null) => (z ? `${typ}: ${z.text || WORT[z.stufe]}` : "");
</script>

<div class="steige" role="list">
  <div class="kopf" aria-hidden="true"><span class="a">Aufzug</span><span class="r">Rolltreppe</span></div>
  {#each zeilen as z (z.name)}
    <div class="zeile" role="listitem">
      <b class="gleis">{z.gleise.length ? z.name : "weitere"}<span class="still">{z.gleise.length ? ` (Gleis ${z.name})` : " Anlagen"}</span></b>
      <i class="steig" aria-hidden="true"></i>
      {#if z.aufzug}
        <span class="anlage a {z.aufzug.stufe}" role="img" aria-label={titel("Aufzug", z.aufzug)} title={titel("Aufzug", z.aufzug)}><Symbol name="aufzug" groesse={16} /></span>
      {/if}
      {#if z.rolltreppe}
        <span class="anlage r {z.rolltreppe.stufe}" role="img" aria-label={titel("Rolltreppe", z.rolltreppe)} title={titel("Rolltreppe", z.rolltreppe)}><Symbol name="rolltreppe" groesse={16} /></span>
      {/if}
      {#if z.text}<span class="text {z.stufe}">{z.text}</span>{/if}
    </div>
  {/each}
</div>

<style>
  /* Raster: Gleis, Aufzug, Rolltreppe, Text. Der Bahnsteig läuft hinter den Kreisen bis zum Rand oder bis zum Text. */
  .steige { display: grid; grid-template-columns: minmax(40px, max-content) 40px 40px minmax(0, 1fr); column-gap: var(--a-2); }
  .kopf, .zeile { display: grid; grid-column: 1 / -1; grid-template-columns: subgrid; }
  .kopf { font-size: var(--t-klein); line-height: 16px; color: var(--tinte-2); }
  .kopf .a { grid-column: 2; justify-self: center; }
  .kopf .r { grid-column: 3 / -1; padding-left: 8px; }
  .zeile { grid-template-rows: minmax(24px, auto); padding: 4px 0; }
  .gleis { grid-column: 1; grid-row: 1; align-self: center; padding-right: var(--a-2); font-weight: 600; line-height: 24px; white-space: nowrap; }
  .steig { grid-column: 2 / -1; grid-row: 1; align-self: center; height: 14px; border-radius: 7px; background: var(--flaeche); }
  .anlage { grid-row: 1; align-self: center; justify-self: center; width: 24px; height: 24px; border-radius: 50%; display: grid; place-items: center; position: relative;
    background: var(--f); color: var(--grund); }
  .anlage.a { grid-column: 2; }
  .anlage.r { grid-column: 3; }
  .gut { --f: var(--f-gut); }
  .zaeh { --f: var(--f-zaeh); }
  .schlecht { --f: var(--f-schlecht); }
  .unbekannt { --f: var(--linie-2); }
  .anlage.zaeh { color: var(--auf-gelb); }
  .text { grid-column: 4; grid-row: 1; align-self: stretch; display: flex; align-items: center; padding-left: var(--a-2); background: var(--grund); position: relative; font-size: var(--t-klein); line-height: 16px; font-weight: 600; }
  .text.gut { color: var(--tinte-2); }
  .text.zaeh { color: var(--zaeh); }
  .text.schlecht { color: var(--schlecht); }
  .still { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
</style>
