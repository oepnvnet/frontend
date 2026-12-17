<script>
  import { Deutschlandkarte, Hinweis, Tagesverlauf } from "@oepnvnet/style";
  import Auswahl from "../../lib/Auswahl.svelte";
  import Laden from "../../lib/Laden.svelte";
  import { einTag, leseAuswahl, mitWert, serverAuswahl } from "../../lib/auswahl.js";
  import { hole, holeEinmal } from "../../lib/daten.js";
  import { setze, weg } from "../../lib/weg.svelte.js";
  import { fenster } from "../../lib/zeit.js";
  import { stunden } from "../ort/kopf.js";
  import { gleisPasst, gleisSatz, kartenOrte, kopfsatz, nebensatz } from "./erkunden.js";

  /**
   * Erkunden mit geladenem Verzeichnis (vz): zuerst die Antwort, darunter die Auswahl in einer Zeile, dann der Verlauf,
   * die Gleiswechsel und die Karte. Antwort und Rest teilen sich eine Frage an den Server.
   */
  let { vz } = $props();

  const KACHELN = ["puenktlichkeit", "mittel", "ausfall", "halte", "echtzeitanteil", "p90"];
  const auswahl = $derived(leseAuswahl(weg.frage, { dimensionen: vz.dimensionen.map((d) => d.schluessel), kennzahlen: vz.kennzahlen.map((k) => k.schluessel) }));

  async function lade(a) {
    const mitFenster = !a.von && (await fenster({}, holeEinmal));
    const basis = serverAuswahl(a, mitFenster);
    // Was abgeschlossen ist, ändert sich nicht mehr und gilt für die Sitzung
    const lies = a.von ? holeEinmal : hole;
    const bahnhof = a.bedingungen.find((b) => b.dimension === "bahnhof" && b.operator === "ist" && b.werte.length === 1)?.werte[0] ?? "";
    const [d, karte, gleis] = await Promise.all([
      lies("/erkunden/abfrage", { ...basis, kennzahl: a.kennzahl, verlauf: true, kacheln: KACHELN, listen: [] }),
      a.kennzahl === "puenktlichkeit" ? lies("/erkunden/karte", { ...basis, kennzahl: a.kennzahl }).catch(() => null) : null,
      gleisPasst(a.bedingungen) ? lies("/muster/gleiswechsel", { von: basis.von, bis: basis.bis, bahnhof }).catch(() => null) : null,
    ]);
    return { a, d, orte: kartenOrte(karte), gleis: gleisSatz(gleis, bahnhof) };
  }

  // Eine Frage je Auswahl; beide Teile der Seite bekommen dieselbe Antwort
  const frage = $derived.by(() => {
    const a = auswahl;
    let antwort;
    return () => (antwort ??= lade(a));
  });
</script>

<div class="antwort">
  <Laden {frage} zeilen={2}>
    {#snippet children({ a, d })}
      {@const kopf = kopfsatz(d, a.kennzahl, a.toleranz)}
      {#if kopf}
        <h1>{kopf.vorne}<span class={kopf.stufe}>{kopf.zahl}</span>{kopf.hinten}</h1>
      {:else}
        <h1>In dieser Auswahl gibt es keine Halte mit Echtzeit.</h1>
      {/if}
    {/snippet}
  </Laden>
</div>

<Auswahl verzeichnis={vz} {auswahl} />

<Laden {frage} zeilen={6}>
  {#snippet children({ a, d, orte, gleis })}
    {@const kopf = kopfsatz(d, a.kennzahl, a.toleranz)}
    <!-- Eine Karte mit wenigen Punkten sagt nichts: sie kommt ab zehn Bahnhöfen -->
    {@const karte = orte.length >= 10}
    <div class="erkunden" class:ohneKarte={!karte}>
      <div class="lauf">
        {#if kopf}
          <p class="lesen">{#each nebensatz(d, a.kennzahl) as [t, fett]}{#if fett}<b>{t}</b>{:else}{t}{/if}{/each}</p>
        {:else}
          <p class="lesen">Einen längeren Zeitraum wählen oder eine Wahl herausnehmen.</p>
        {/if}
        {#each d.hinweise ?? [] as h}<Hinweis art="vorsicht">{h}</Hinweis>{/each}

        {#if kopf && a.kennzahl === "puenktlichkeit" && einTag(a) && d.verlauf_stufe === "stunde"}
          {@const werte = stunden(d.verlauf, a.von || null)}
          <h2>Stunde für Stunde</h2>
          <Tagesverlauf werte={werte.map((w) => (w.leer ? null : { anteil: w.anteil }))} />
        {/if}

        {#if gleis}
          <h2>Gleiswechsel</h2>
          <p class="lesen">{gleis}</p>
        {/if}
      </div>
      {#if karte}
        <div class="karte">
          <Deutschlandkarte {orte} onwahl={(o) => setze(mitWert(weg.frage, "bahnhof", "ist", o.name))} />
        </div>
      {/if}
    </div>
  {/snippet}
</Laden>

<style>
  /* Die Antwort hat ihre Höhe, bevor sie da ist: zwei Zeilen der Überschrift, auf Telefonen drei */
  .antwort { min-height: calc(2 * 1.14 * var(--t-aussage)); }
  .antwort :global(h1) { max-width: 20em; }
  .erkunden { display: grid; grid-template-columns: minmax(0, 7fr) minmax(0, 5fr); gap: var(--a-8); align-items: start; }
  .erkunden.ohneKarte { grid-template-columns: minmax(0, 1fr); }
  .lauf :global(h2) { font-size: var(--t-abschnitt); line-height: 1.3; letter-spacing: -.01em; }
  @media (max-width: 860px) {
    .erkunden { grid-template-columns: minmax(0, 1fr); gap: var(--a-7); }
  }
  @media (max-width: 640px) {
    .antwort { min-height: calc(3 * 1.14 * var(--t-aussage)); }
  }
</style>
