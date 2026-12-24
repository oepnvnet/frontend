<script lang="ts">
  import { Rundknopf, Symbol } from "@oepnvnet/style";
  import { hole } from "../../lib/daten.ts";
  import { anzeigeZeilen, ladeAnzeige, TAKT, uhrzeit, type Anzeigezeile } from "./anzeige.ts";
  import type { Tafelwahl, Verkehrswahl } from "./tafel.ts";

  interface Props {
    ort: string;
    art: Tafelwahl["art"];
    verkehr: Verkehrswahl;
    onzu?: () => void;
  }

  /**
   * Die Tafel im Vollbild, groß wie am Bahnsteig: die nächsten Abfahrten oder Ankünfte ab jetzt, jede halbe Minute frisch.
   * ort, art ("ab", "an"), verkehr wie auf der Ortsseite. onzu(): die Anzeige ist zu (Knopf, Esc oder Ende des Vollbilds).
   * Wo der Browser kein Vollbild kann, liegt sie über der ganzen Seite. Der Bildschirm bleibt an, solange sie offen ist.
   */
  let { ort, art, verkehr, onzu }: Props = $props();

  let flaeche = $state<HTMLElement>();
  let zeilen = $state<Anzeigezeile[] | null>(null);
  let fehler = $state("");
  let uhr = $state(uhrzeit());

  async function lade() {
    try {
      zeilen = anzeigeZeilen(await ladeAnzeige(hole, { ort, art, verkehr }));
      fehler = "";
    } catch (e) {
      // Die letzten Zeilen bleiben stehen; der Satz sagt, dass sie nicht frisch sind
      fehler = (e as Error).message;
    }
  }

  $effect(() => {
    lade();
    const takt = setInterval(lade, TAKT);
    const sekunde = setInterval(() => (uhr = uhrzeit()), 1000);
    return () => { clearInterval(takt); clearInterval(sekunde); };
  });

  $effect(() => {
    let sperre: WakeLockSentinel | null = null, offen = true;
    const voll = flaeche?.requestFullscreen?.();
    voll?.catch?.(() => {});
    const wechsel = () => { if (!document.fullscreenElement) onzu?.(); };
    document.addEventListener("fullscreenchange", wechsel);
    navigator.wakeLock?.request?.("screen").then((s) => { if (offen) sperre = s; else s.release(); }, () => {});
    return () => {
      offen = false;
      document.removeEventListener("fullscreenchange", wechsel);
      sperre?.release?.();
      if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
    };
  });

  function taste(e: KeyboardEvent) {
    if (e.key === "Escape") onzu?.();
  }
</script>

<svelte:window onkeydown={taste} />

<div class="anzeige" bind:this={flaeche} role="dialog" aria-modal="true" aria-label="{art === 'an' ? 'Ankünfte' : 'Abfahrten'} in {ort}">
  <header>
    <h1>{ort}</h1>
    <span class="uhr">{uhr}</span>
    <Rundknopf symbol="zu" titel="Vollbild schließen" onclick={() => onzu?.()} />
  </header>
  <div class="zeile kopf" aria-hidden="true"><span>Zeit</span><span>Linie</span><span>{art === "an" ? "Von" : "Nach"}</span><span class="g">Gleis</span><span></span></div>
  <ol>
    {#each zeilen ?? [] as z (z.schluessel)}
      <li class="zeile" class:aus={z.ausfall}>
        <span class="zeit">{z.zeit}</span>
        <b class="linie">{z.linie}</b>
        <b class="ziel">{z.ziel}</b>
        <span class="g" class:neu={z.neuesGleis}>{z.gleis}</span>
        <span class="hinweis {z.stufe}">{#if z.ausfall}<Symbol name="ausfall" />{/if}{z.hinweis}</span>
      </li>
    {/each}
  </ol>
  {#if zeilen && !zeilen.length}<p class="still">{art === "an" ? "In der nächsten Zeit kommt hier nichts an." : "In der nächsten Zeit fährt hier nichts ab."}</p>{/if}
  {#if fehler}<p class="still" role="status">Nicht aktuell: {fehler}</p>{/if}
</div>

<style>
  /* Über der ganzen Seite, auch ohne Vollbild des Browsers. Die Schrift wächst mit dem Bildschirm, zwölf Zeilen passen immer */
  .anzeige { position: fixed; inset: 0; z-index: 100; overflow: hidden; background: var(--grund); color: var(--tinte);
    --gross: clamp(16px, min(4.1vh, 3.4vw), 64px); padding: calc(var(--gross) * .6) calc(var(--gross) * .9);
    display: grid; grid-template-rows: auto auto 1fr auto; font-variant-numeric: tabular-nums; }
  header { display: grid; grid-template-columns: minmax(0, 1fr) auto auto; align-items: center; gap: var(--a-5); margin-bottom: calc(var(--gross) * .4); }
  h1 { font-size: calc(var(--gross) * 1.1); line-height: 1.15; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .uhr { font-size: calc(var(--gross) * 1.1); font-weight: 600; }
  ol { list-style: none; margin: 0; padding: 0; }
  .zeile { display: grid; grid-template-columns: 4.6ch minmax(0, 5.5ch) minmax(0, 1fr) 3.5ch 5ch; gap: 0 calc(var(--gross) * .6); align-items: baseline;
    font-size: var(--gross); line-height: 1.6; border-top: 1px solid var(--linie); }
  .kopf { font-size: calc(var(--gross) * .42); line-height: 2; color: var(--tinte-2); border-top: 0; }
  .linie, .ziel { font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .g { text-align: right; }
  .g.neu { color: var(--zaeh); font-weight: 600; }
  .hinweis { text-align: right; font-weight: 600; white-space: nowrap; }
  .hinweis.zaeh { color: var(--zaeh); }
  .hinweis.schlecht { color: var(--schlecht); }
  /* Ein Ausfall ist durchgestrichen, und sein Hinweis mit dem Kreuz nimmt auch den Platz des Gleises */
  .aus .zeit, .aus .linie, .aus .ziel { text-decoration: line-through; text-decoration-thickness: .08em; color: var(--tinte-2); }
  .aus .g { display: none; }
  .aus .hinweis { grid-column: 4 / -1; }
  .hinweis :global(.symbol) { display: inline-block; width: 1em; height: 1em; margin-right: .25em; vertical-align: -.15em; }
  .still { font-size: calc(var(--gross) * .5); color: var(--tinte-2); }
  /* Hochkant auf dem Telefon: zwei Zeilen je Fahrt, oben Zeit, Linie, Gleis und Hinweis, darunter das Ziel über die Breite */
  @media (max-aspect-ratio: 3/4) {
    .anzeige { --gross: clamp(18px, 6vw, 40px); }
    .zeile { grid-template-columns: 4.6ch minmax(0, 1fr) auto auto; grid-template-areas: "zeit linie g hinweis" ". ziel ziel ziel";
      line-height: 1.3; padding: .3em 0; }
    .zeit { grid-area: zeit; }
    .linie { grid-area: linie; }
    .ziel { grid-area: ziel; font-weight: 500; }
    .g { grid-area: g; }
    .hinweis { grid-area: hinweis; }
    .aus .hinweis { grid-area: 1 / 3 / 2 / 5; }
    .kopf { display: none; }
  }
</style>
