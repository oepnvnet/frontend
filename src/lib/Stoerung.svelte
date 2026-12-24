<script lang="ts">
  import { Fahrt, Knopf } from "@oepnvnet/style";
  import Ortssuche from "./Ortssuche.svelte";
  import { geh, pfad } from "./weg.svelte.ts";

  interface Props {
    art?: "fehlt" | "fehler";
    adresse?: string;
    nochmal?: () => void;
  }

  /**
   * Die Seite für alles, was nicht fährt. art "fehlt": unter der Adresse gibt es nichts; sie steht als
   * ausgefallene Fahrt der Linie 404 da. art "fehler": beim Anzeigen ging etwas schief; `nochmal` versucht es erneut.
   * Das Bild ist das Zeichen, auseinandergeraten: der Ring ist der Fahrplan (Soll), die Scheibe das, was war (Ist).
   * Ein Klick bringt beide wieder zusammen.
   */
  let { art = "fehlt", adresse = "", nochmal }: Props = $props();

  let beisammen = $state(false);
</script>

<section class="stoerung">
  <div class="text">
    {#if art === "fehlt"}
      <h1>Diese Seite <span class="schlecht">fällt aus.</span></h1>
      <p class="lesen">Unter dieser Adresse fährt nichts. Vielleicht ist sie vertippt oder veraltet.</p>
      <div class="tafel"><Fahrt minute="04" linie="404" ziel={adresse || "unbekannt"} ausfall /></div>
    {:else}
      <h1>Auf dieser Seite gibt es eine <span class="schlecht">Betriebsstörung.</span></h1>
      <p class="lesen">Beim Anzeigen ging etwas schief. Meist hilft es, es noch einmal zu versuchen.</p>
    {/if}
    <div class="weiter">
      {#if art === "fehler" && nochmal}
        <Knopf onclick={nochmal}>Noch einmal versuchen</Knopf>
        <Knopf art="zweit" href="/">Zum Überblick</Knopf>
      {:else}
        <Knopf href="/">Zum Überblick</Knopf>
      {/if}
      <div class="suche"><Ortssuche onwahl={(ort) => geh(pfad("ort", ort))} /></div>
    </div>
  </div>

  <button class="bild" type="button" aria-pressed={beisammen} aria-label="Soll und Ist zusammenbringen" onclick={() => (beisammen = !beisammen)}>
    <svg viewBox="0 0 400 320" aria-hidden="true">
      <circle class="scheibe" cx="0" cy="0" r="75" />
      <circle class="ring" cx="300" cy="100" r="56.25" />
      <text class="soll" x="300" y="206">Soll</text>
      <text class="ist" x="0" y="0">Ist</text>
    </svg>
  </button>
</section>

<style>
  .stoerung { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 400px); gap: var(--a-7); align-items: center; padding: var(--a-6) 0; }
  .text > * + * { margin-top: var(--a-5); }
  h1 { max-width: 13em; }
  .tafel { max-width: 420px; }
  .weiter { display: flex; flex-wrap: wrap; align-items: center; gap: var(--a-2) var(--a-3); }
  .suche { flex: 0 1 280px; min-width: 200px; }

  .bild { border: 0; padding: 0; background: none; cursor: pointer; border-radius: var(--r-ebene); display: block; width: 100%; }
  svg { display: block; width: 100%; height: auto; overflow: visible; }
  .ring { fill: none; stroke: var(--tinte); stroke-width: 37.5; }
  /* Die Scheibe liegt weit ab vom Ring; beisammen sitzt sie wie im Zeichen links unten dahinter */
  .scheibe { fill: var(--gelb); transform: translate(92px, 232px); transition: transform .6s cubic-bezier(.3, 0, .2, 1); }
  .bild[aria-pressed="true"] .scheibe { transform: translate(252px, 148px); }
  text { font-size: 15px; font-weight: 500; fill: var(--tinte-2); text-anchor: middle; }
  .ist { transform: translate(92px, 237px); fill: var(--auf-gelb); transition: transform .6s cubic-bezier(.3, 0, .2, 1), opacity .3s; }
  .soll { transition: opacity .3s; }
  .bild[aria-pressed="true"] .ist { transform: translate(252px, 153px); opacity: 0; }
  .bild[aria-pressed="true"] .soll { opacity: 0; }

  @media (prefers-reduced-motion: reduce) { .scheibe, .ist, .soll { transition: none; } }
  @media (max-width: 860px) {
    .stoerung { grid-template-columns: minmax(0, 1fr); gap: var(--a-5); padding: var(--a-4) 0; }
    .bild { max-width: 300px; }
  }
</style>
