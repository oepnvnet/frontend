<script lang="ts">
  import { Planmarke, Symbol, Tagestreifen } from "@oepnvnet/style";
  import { ausfallSatz, streifen, umstiegKlappte, umstiegText, verpasstText, zeileSatz, zeileZahlen } from "./rangliste.ts";
  import type { Stufe } from "@oepnvnet/style";
  import type { Tagesart } from "../../lib/antworten.ts";
  import type { Abfahrt } from "./abfahrten.ts";

  interface Props {
    z: Abfahrt;
    tagesart?: Tagesart;
    stufe?: Stufe;
    empfohlen?: boolean;
    offen?: boolean;
    onumschalten?: () => void;
    href?: string;
    fahrtHref?: (tag: string, ab: string) => string;
  }

  /**
   * Eine Abfahrt als Zeile: links die Abfahrt (empfohlene in der gelben Scheibe), daneben Linie, Umstieg und ein Satz
   * zur Ankunft, rechts die Planmarke (Ring: Plan, Punkt: meist, Strich bis zur spätesten) mit „3 von 3 pünktlich“.
   * Ein Ausfall und ein verpasster Anschluss stehen mit Zeichen in einer eigenen Zeile. Die ganze Zeile öffnet den Tagestreifen dieser Abfahrt.
   * z: aus abfahrten(). stufe: Farbe der Marke ("gut", "zaeh", "schlecht"). empfohlen: in der Überschrift genannt.
   * offen, onumschalten: ob der Tagestreifen offen ist. href: statt aufzuklappen dorthin führen (Beispiele).
   * fahrtHref(tag, ab): eine Abfahrt an einem Tag im Einzelnen.
   */
  let { z, tagesart = "alle", stufe = "gut", empfohlen = false, offen = false, onumschalten, href = "", fahrtHref }: Props = $props();

  const id = $props.id();
  const satz = $derived(zeileSatz(z, tagesart));
  const zahlen = $derived(zeileZahlen(z));
  const umstieg = $derived(umstiegText(z));
  const klappte = $derived(umstiegKlappte(z, tagesart));
  const verpasst = $derived(verpasstText(z, tagesart));
  const ausfall = $derived(ausfallSatz(z, tagesart));
</script>

{#snippet inhalt()}
  <span class="zeit" class:empfohlen>{#if empfohlen}<span class="vorlesen">{"Empfohlen: "}</span>{/if}{z.ab}</span>
  <span class="was">
    <span class="oben"><b class="linie">{z.name}</b>{#if umstieg}<span class="umstieg" class:schlecht={verpasst}>{umstieg}{#if klappte}, {klappte}{/if}</span>{/if}</span>
    <span class="satz">{#each satz as [t, art]}{#if art}<b class={art}>{t}</b>{:else}{t}{/if}{/each}</span>
    {#if ausfall}<span class="verpasst"><Symbol name="ausfall" groesse={16} />{ausfall}</span>{/if}
    {#if verpasst}<span class="verpasst"><Symbol name="warnung" groesse={16} />{verpasst}</span>{/if}
  </span>
  <span class="bild">
    <Planmarke meist={z.meist == null ? null : z.meist - z.plan} spaet={z.laengste == null ? null : z.laengste - z.plan} nie={z.nie > 0} {stufe} />
    <span class="zahlen"><span class="anzahl {stufe}">{zahlen.anzahl}</span><span class="spanne"><span class="vorlesen">{", "}</span>{zahlen.spanne}</span></span>
  </span>
  <span class="pfeil"><Symbol name={href ? "weiter" : "unten"} groesse={16} /></span>
{/snippet}

<div class="abfahrt" class:offen>
  {#if href}
    <a class="kopf" {href}>{@render inhalt()}</a>
  {:else}
    <button type="button" class="kopf" aria-expanded={offen} aria-controls="{id}-tage" onclick={() => onumschalten?.()}>{@render inhalt()}</button>
    {#if offen}
      <div class="tage" id="{id}-tage">
        <Tagestreifen tage={streifen(z, fahrtHref)} name="{z.ab} {z.name} an jedem Tag" mehr="Diesen Tag ansehen" />
      </div>
    {/if}
  {/if}
</div>

<style>
  .abfahrt { border-bottom: 1px solid var(--linie); }
  /* Die ganze Zeile ist der Knopf: Abfahrt, Text, Marke und Pfeil in einem Raster, das die Gruppen teilen */
  .kopf { display: grid; grid-template-columns: 56px minmax(0, 1fr) var(--bild, 240px) 20px; gap: var(--a-1) var(--a-4); align-items: center;
    width: calc(100% + 2 * var(--a-3)); margin: 0 calc(-1 * var(--a-3)); padding: var(--a-4) var(--a-3); border: 0; border-radius: var(--a-3);
    background: none; color: inherit; text-align: left; text-decoration: none; cursor: pointer; font-variant-numeric: tabular-nums; }
  @media (hover: hover) { .kopf:hover { background: var(--flaeche); } }
  .kopf:focus-visible { outline: 2px solid var(--fokus); outline-offset: -2px; }
  .zeit { display: grid; place-items: center; width: 56px; height: 56px; border-radius: 50%; font-weight: 600; }
  .zeit.empfohlen { background: var(--gelb); color: var(--auf-gelb); }
  .was { display: grid; gap: 2px; min-width: 0; }
  .oben { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0 var(--a-3); }
  .linie { font-weight: 600; }
  .umstieg { font-size: var(--t-klein); color: var(--tinte-2); }
  .umstieg.schlecht { color: var(--schlecht); font-weight: 500; }
  .satz { color: var(--tinte-2); line-height: 1.45; }
  .satz b { font-weight: 600; color: var(--tinte); }
  .satz b.schlecht { color: var(--schlecht); }
  .verpasst { display: flex; gap: var(--a-2); align-items: flex-start; margin-top: 2px; line-height: 1.4; font-size: var(--t-klein); font-weight: 600; color: var(--schlecht); }
  .verpasst :global(.symbol) { margin-top: calc((1.4em - 16px) / 2); }
  .bild { display: grid; gap: var(--a-1); }
  .zahlen { display: flex; justify-content: space-between; gap: var(--a-3); font-size: var(--t-klein); white-space: nowrap; }
  .anzahl { font-weight: 600; }
  .spanne { color: var(--tinte-2); }
  .pfeil { display: grid; place-items: center; color: var(--tinte-2); transition: rotate .12s; }
  .offen .pfeil { rotate: 180deg; }
  .tage { padding: var(--a-1) 0 var(--a-5) calc(56px + var(--a-4)); }
  .vorlesen { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }

  /* Schmal: die Marke unter dem Text, über dessen ganze Breite */
  @container abfahrten (max-width: 599px) {
    .kopf { grid-template-columns: 48px minmax(0, 1fr) 20px; gap: var(--a-2) var(--a-3); align-items: start; }
    .zeit { width: 48px; height: 48px; font-size: var(--t-klein); }
    .pfeil { grid-column: 3; grid-row: 1; margin-top: 14px; }
    .bild { grid-column: 2 / 4; grid-row: 2; }
    .tage { padding-left: 0; }
  }
  @media (prefers-reduced-motion: reduce) { .pfeil { transition: none; } }
</style>
