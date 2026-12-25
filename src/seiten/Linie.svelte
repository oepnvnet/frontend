<script lang="ts">
  import { Balkenliste, Knopf, Leer, Liste, Tagesverlauf, Verlauf, ZehnPunkte, Zurueck } from "@oepnvnet/style";
  import Laden from "../lib/Laden.svelte";
  import SoGerechnet from "../lib/SoGerechnet.svelte";
  import { holeEinmal } from "../lib/daten.ts";
  import { weg } from "../lib/weg.svelte.ts";
  import { linieGenannt } from "../lib/zuege.ts";
  import { linieAuswerten, linienfrage, linienName, richtungen, zeitraum } from "./linie/linie.ts";

  /**
   * Eine Linie über die letzten vier Wochen: wie pünktlich, Tag für Tag, und wo auf ihrer Strecke sie Verspätung
   * sammelt. Stunden und Wochentage auf Wunsch. Jeder Tag und jeder Halt führt weiter. Vergangene Tage ändern sich
   * nicht; die Antworten gelten für die Sitzung.
   */
  const name = $derived(weg.teile[0]);
  const teile = $derived(linienName(name));
  const frage = $derived.by(() => { const n = name; return async () => linieAuswerten(await holeEinmal("/erkunden/abfrage", linienfrage(n)), n); });
  const frageStrecke = $derived.by(() => { const n = name; return async () => richtungen(await holeEinmal("/muster/linienverlauf", { ...zeitraum(), linie: n })); });

  let richtung = $state(0);
  let mehr = $state(false);
  let streckeDa = $state(false);

  $effect(() => { document.title = `${linieGenannt(teile.kurz)}${teile.betreiber ? " (" + teile.betreiber + ")" : ""}: Pünktlichkeit der letzten vier Wochen | oepnv.net`; });
</script>

<div class="linie">
  <Zurueck href="/">Deutschland</Zurueck>
  <Laden {frage} zeilen={5}>
    {#snippet children(z)}
      {#if z.leer}
        <Leer titel="Für {linieGenannt(teile.kurz)} wurden in den letzten vier Wochen keine tatsächlichen Zeiten gemeldet.">Such die Linie oben und wähl sie aus der Liste.</Leer>
      {:else}
        <div class="lauf">
          <h1>{z.kopf.vorne}<span class={z.kopf.stufe}>{z.kopf.zahl}</span>{z.kopf.hinten}</h1>
          <ZehnPunkte von={z.kopf.von} />
          <p class="lesen">{#if teile.betreiber}{teile.betreiber}.{" "}{/if}{#each z.satz as [t, fett]}{#if fett}<b>{t}</b>{:else}{t}{/if}{/each}</p>
          <h2>Tag für Tag</h2>
          <Verlauf werte={z.tage} />

          <Laden frage={frageStrecke} zeilen={6} bind:da={streckeDa}>
            {#snippet children(r)}
              {#if r.length}
                {@const jetzt = r[Math.min(richtung, r.length - 1)]}
                <div class="lauf strecke">
                  <h2>Wo sie Verspätung sammelt</h2>
                  {#if r.length > 1}
                    <!-- Eine Liste statt Knöpfen: die Namen der Ziele sind zu lang für eine Zeile auf dem Telefon -->
                    <div class="richtung"><Liste name="Richtung" optionen={r.map((x, i) => ({ wert: String(i), name: "nach " + x.ziel }))} wert={String(Math.min(richtung, r.length - 1))} onwahl={(w) => (richtung = Number(w))} /></div>
                  {/if}
                  <p class="lesen">{#if r.length === 1}Nach {jetzt.ziel}:{" "}{/if}{#each jetzt.satz as [t, fett]}{#if fett}<b>{t}</b>{:else}{t}{/if}{/each}</p>
                  <Balkenliste zeilen={jetzt.halte} bis={jetzt.bis} ordnung="gegeben" menge="Halte" anzahl={10} />
                  {#if jetzt.halte.some((h) => !h.stufe)}<p class="hinweis-grau">Graue Balken: hier hielten weniger als ein Fünftel der Fahrten.</p>{/if}
                </div>
              {/if}
            {/snippet}
          </Laden>

          {#if streckeDa && (z.wann || z.wochentage.length)}
            {#if mehr}
              <h2>Nach Stunde und Wochentag</h2>
              {#if z.wann}<p class="lesen">{z.wann}</p>{/if}
              <Tagesverlauf werte={z.stunden} />
              {#if z.wochentage.length}<Balkenliste zeilen={z.wochentage} ordnung="gegeben" bis={100} />{/if}
            {:else}
              <div class="mehr"><Knopf art="text" onclick={() => (mehr = true)}>Nach Stunde und Wochentag</Knopf></div>
            {/if}
          {/if}
        </div>
        <SoGerechnet><p>{z.grundlage} Pünktlich heißt höchstens 5 Minuten später als im Fahrplan. Wo sie Verspätung sammelt: die mittlere Verspätung an jedem Halt in der Folge der Fahrt; Halte, an denen weniger als ein Fünftel der Fahrten hielt, stehen grau.</p></SoGerechnet>
      {/if}
    {/snippet}
  </Laden>
</div>

<style>
  .linie { max-width: 860px; }
  .linie > :global(:first-child) { margin: 0 0 var(--a-3) -4px; }
  h1 { max-width: 17em; }
  .lauf :global(h2) { font-size: var(--t-abschnitt); line-height: 1.3; letter-spacing: -.01em; }
  .strecke { margin-top: var(--a-7); }
  .richtung { max-width: 360px; }
  .hinweis-grau { font-size: 12px; color: var(--tinte-2); margin-top: var(--a-2); }
  .mehr { margin-left: -6px; }
</style>
