<script>
  import { Knopf, Leer, Wahl, ZehnPunkte, Zurueck } from "@oepnvnet/style";
  import Laden from "../lib/Laden.svelte";
  import Tagwahl from "../lib/Tagwahl.svelte";
  import { hole, holeEinmal } from "../lib/daten.js";
  import { pfad, setze, weg } from "../lib/weg.svelte.js";
  import { gewaehlterTag, tag as tagVon } from "../lib/zeit.js";
  import Anschluesse from "./ort/Anschluesse.svelte";
  import Bahnsteige from "./ort/Bahnsteige.svelte";
  import Stundenwahl from "./ort/Stundenwahl.svelte";
  import Tafel from "./ort/Tafel.svelte";
  import { holeAnschluesse, holeOrt, holeZugang } from "./ort/fragen.js";
  import { ersteStunde, stunden, stundeInDeutschland, tagMitten } from "./ort/kopf.js";

  /** Ein Ort an einem Tag: wie pünktlich, Stunde für Stunde, die Tafel, der Weg zum Gleis und die Anschlüsse. */

  const ort = $derived(weg.teile[0]);
  const tag = $derived(gewaehlterTag(weg.frage));
  const heute = $derived(tag === tagVon(0));
  // Ein vergangener Tag ändert sich nicht mehr; seine Antworten gelten für die ganze Sitzung
  const lies = $derived(heute ? hole : holeEinmal);
  const zurueck = $derived(pfad("ueberblick", { tag: weg.frage.tag }));

  let art = $state("ab");
  // Wo Züge und Busse halten, zeigt die Tafel zuerst die Züge
  let verkehr = $state("zuege");
  const ARTEN = [{ wert: "ab", name: "Abfahrt" }, { wert: "an", name: "Ankunft" }];
  const VERKEHRE = [{ wert: "zuege", name: "Züge" }, { wert: "strasse", name: "Bus und Tram" }, { wert: "alle", name: "Alle" }];

  // Laden ruft die Frage erst nach einem Takt; jede Frage liest ihre Werte hier, damit eine Änderung neu lädt
  const frageOrt = $derived.by(() => { const l = lies, o = ort, t = tag; return () => holeOrt(l, o, t); });
  const frageZugang = $derived.by(() => { const l = lies, o = ort, t = tag; return () => holeZugang(l, o, t); });
  const frageAnschluss = $derived.by(() => { const l = lies, o = ort, t = tag; return () => holeAnschluesse(l, o, t); });

  $effect(() => {
    document.title = `${ort}: Pünktlichkeit am ${new Date(tag + "T12:00:00Z").toLocaleDateString("de-DE", { day: "numeric", month: "long", timeZone: "UTC" })} | oepnv.net`;
  });
</script>

<div class="zwei ort">
  <div class="oben">
    <Zurueck href={zurueck}>Deutschland</Zurueck>
    <Tagwahl />
  </div>
</div>

<Laden frage={frageOrt} zeilen={4}>
  {#snippet children({ tag: t, d, k, bekannt })}
    {#if k.leer}
      <div class="leer">
        {#if bekannt}
          <Leer titel="Für {ort} gibt es {tagMitten(t)}{t === tagVon(0) ? ' noch' : ''} keine Halte mit Echtzeit.">
            Oben einen anderen Tag wählen.
          </Leer>
        {:else}
          <Leer titel="Einen Ort namens „{ort}“ kennt oepnv.net nicht.">
            Den Namen über die Suche oben wählen, so wie er dort steht.
            {#snippet aktion()}<Knopf href={zurueck}>Zum Überblick</Knopf>{/snippet}
          </Leer>
        {/if}
      </div>
    {:else}
      {@const werte = stunden(d.verlauf)}
      {@const erste = ersteStunde(weg.frage, werte, { heute: t === tagVon(0), stundeJetzt: stundeInDeutschland() })}
      <div class="zwei ort" class:allein={!k.bahn}>
        <div class="lauf links">
          <h1>{k.vorne}<span class={k.stufe}>{k.zahl}</span>{k.hinten}</h1>
          <ZehnPunkte von={k.von} />
          <p class="lesen">{#each k.satz as [text, fett]}{#if fett}<b>{text}</b>{:else}{text}{/if}{/each}</p>
          <div class="tafelteil">
            <Stundenwahl {werte} gewaehlt={erste} onwahl={(s) => setze({ stunde: String(s) })} />
            <div class="wahlzeile">
              <Wahl optionen={ARTEN} bind:wert={art} name="Abfahrt oder Ankunft" />
              {#if k.bahn && k.strasse}<Wahl optionen={VERKEHRE} bind:wert={verkehr} name="Verkehrsmittel" />{/if}
            </div>
            <Tafel {ort} tag={t} {erste} {art} verkehr={k.bahn && k.strasse ? verkehr : "alle"} lies={t === tagVon(0) ? hole : holeEinmal} />
          </div>
        </div>

        {#if k.bahn}
          <div class="rechts">
            <Laden frage={frageZugang} zeilen={6}>
              {#snippet children(z)}
                {#if z.satz}
                  <h2>{z.satz}</h2>
                  <Bahnsteige zeilen={z.zeilen} />
                {:else if z.hinweis}
                  <p class="lesen">{z.hinweis}</p>
                {/if}
              {/snippet}
            </Laden>
            <Laden frage={frageAnschluss} zeilen={6}>
              {#snippet children(a)}
                {#if a.satz}
                  <h2>{a.satz.vorne}<span class={a.satz.stufe}>{a.satz.zahl}</span>{a.satz.hinten}</h2>
                  <p class="lesen">{#each a.text as [text, fett]}{#if fett}<b>{text}</b>{:else}{text}{/if}{/each}</p>
                  {#if a.punkte.length}<Anschluesse punkte={a.punkte} von={a.von} bis={a.bis} />{/if}
                {:else if a.hinweis}
                  <p class="lesen">{a.hinweis}</p>
                {/if}
              {/snippet}
            </Laden>
          </div>
        {/if}
      </div>
    {/if}
  {/snippet}
</Laden>

<style>
  .oben { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--a-2) var(--a-4); margin: 0 0 var(--a-3) -4px; }
  .ort { grid-template-columns: minmax(0, 7fr) minmax(0, 5fr); gap: var(--a-8); }
  /* Ohne Bahnhof gibt es rechts nichts; dann nimmt die Tafel die ganze Breite */
  .ort.allein { grid-template-columns: minmax(0, 1fr); }
  h1 { max-width: 17em; }
  .allein .lesen, .allein :global(.stundenwahl) { max-width: calc((100% - var(--a-8)) * 7 / 12); }
  .tafelteil { margin-top: var(--a-6); }
  .tafelteil :global(.wahlzeile) { margin: var(--a-5) 0 var(--a-3); }
  .rechts { display: grid; gap: var(--a-4); }
  .rechts :global(h2) { font-size: var(--t-abschnitt); line-height: 1.3; letter-spacing: -.01em; }
  .rechts :global(h2:not(:first-child)) { margin-top: var(--a-7); }
  .leer { margin-top: var(--a-6); }
  @media (max-width: 860px) {
    .ort { grid-template-columns: minmax(0, 1fr); gap: var(--a-7); }
  }
</style>
