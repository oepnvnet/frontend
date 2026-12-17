<script>
  import { Rundknopf, ZehnPunkte } from "@oepnvnet/style";
  import Laden from "../../lib/Laden.svelte";
  import { holeEinmal } from "../../lib/daten.js";
  import { pfad } from "../../lib/weg.svelte.js";
  import { vonZehn } from "../../lib/zeit.js";
  import { abfahrten } from "./abfahrten.js";
  import { adresse, leseFrage, serverFrage, TAGESARTEN } from "./frage.js";
  import { lies, vergiss } from "./strecken.js";
  import { holeReisezeiten } from "./rechnung.js";
  import { antwortSatz } from "./saetze.js";

  /**
   * Bevor jemand fragt: drei Strecken mit ihrer echten Antwort, werktags von 6 bis 9 Uhr. Die Strecken hat der Server
   * schon gerechnet, die Antwort kommt aus seinem Zwischenspeicher. Ein Tipp öffnet die ganze Antwort.
   * Darüber die Strecken, die sich jemand in diesem Browser gemerkt hat, mit ihrer Antwort und zum Entfernen.
   */
  let meine = $state(lies());
  const wann = (f) => `${TAGESARTEN.find((t) => t.wert === f.tage)?.name ?? ""}, ${f.vonH} bis ${f.bisH} Uhr`;
  // ohne: die Strecke, deren ganze Antwort die Seite schon zeigt, steht hier nicht noch einmal
  let { ohne = null } = $props();
  const ALLE = [
    { von: "Köln Hbf", nach: "Koblenz Hbf" },
    { von: "Hamburg Hbf", nach: "Berlin Hbf" },
    { von: "Bad Salzdetfurth Ortberg", nach: "Hildesheim Hbf" },
  ];
  const STRECKEN = $derived(ALLE.filter((s) => !(ohne && s.von === ohne.von && s.nach === ohne.nach)));

  const frageFuer = (s) => async () => {
    const f = s.vonH != null ? s : leseFrage(s);
    // Je Sitzung einmal: holeEinmal merkt sich die Antwort jeder Seite der Rechnung
    const antwort = await holeReisezeiten(serverFrage(f), { holen: (a, frage, opt) => holeEinmal(a, frage, opt) });
    const zeilen = abfahrten(antwort);
    const satz = antwortSatz(zeilen, antwort, f);
    const beste = zeilen.find((z) => z.schluessel === satz.beste);
    return { satz, beste };
  };
</script>

{#if meine.length}
  <section class="beispiele meine">
    <h2>Meine Strecken</h2>
    {#each meine as s (s.von + s.nach + s.tage + s.vonH + s.bisH)}
      <div class="gemerkt">
        <a class="strecke" href={pfad("verbindung", adresse(s))}>
          <b>{s.von} → {s.nach}</b>
          <span class="wann">{wann(s)}</span>
          <Laden frage={frageFuer(s)} zeilen={1}>
            {#snippet children({ satz, beste })}
              <span class="antwort">
                {#if beste}<ZehnPunkte von={vonZehn(beste.anteil * 100)} groesse={12} />{/if}
                <span>{#each satz.teile as [text, stufe]}{#if stufe}<span class={stufe}>{text}</span>{:else}{text}{/if}{/each}</span>
              </span>
            {/snippet}
          </Laden>
        </a>
        <Rundknopf symbol="zu" titel="{s.von} → {s.nach} vergessen" onclick={() => { vergiss(s); meine = lies(); }} />
      </div>
    {/each}
  </section>
{/if}

<section class="beispiele">
  <h2>Weitere Beispiele</h2>
  {#each STRECKEN as s (s.von + s.nach)}
    <a class="strecke" href={pfad("verbindung", { von: s.von, nach: s.nach })}>
      <b>{s.von} → {s.nach}</b>
      <Laden frage={frageFuer(s)} zeilen={1}>
        {#snippet children({ satz, beste })}
          <span class="antwort">
            {#if beste}<ZehnPunkte von={vonZehn(beste.anteil * 100)} groesse={12} />{/if}
            <span>{#each satz.teile as [text, stufe]}{#if stufe}<span class={stufe}>{text}</span>{:else}{text}{/if}{/each}</span>
          </span>
        {/snippet}
      </Laden>
    </a>
  {/each}
</section>

<style>
  .beispiele { display: grid; gap: var(--a-2); max-width: 720px; }
  h2 { font-size: var(--t-abschnitt); line-height: 1.3; letter-spacing: -.01em; margin-bottom: var(--a-2); }
  /* Jede Strecke eine Zeile zum Tippen: der Name, darunter die Antwort; sie hat ihre Höhe, bevor sie da ist */
  .strecke { display: grid; gap: var(--a-1); min-height: 88px; padding: var(--a-3) var(--a-4); margin: 0 calc(-1 * var(--a-4));
    border-radius: var(--r-ebene); color: inherit; text-decoration: none; transition: background .12s; }
  .strecke:hover { background: var(--flaeche); }
  .strecke:focus-visible { outline: 2px solid var(--tinte); outline-offset: -2px; }
  .antwort { display: flex; gap: var(--a-3); align-items: baseline; color: var(--tinte-2); line-height: 1.5; }
  .antwort :global(.zehn) { flex: none; }
  .meine { margin-bottom: var(--a-7); }
  /* Auf dem Telefon stehen die Punkte über dem Satz, damit er die Breite hat */
  @media (max-width: 480px) {
    .antwort { flex-direction: column; gap: var(--a-1); }
  }
  .gemerkt { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: start; gap: var(--a-2); }
  .gemerkt :global(.rundknopf) { margin-top: var(--a-2); }
  .wann { font-size: var(--t-klein); color: var(--tinte-2); }
</style>
