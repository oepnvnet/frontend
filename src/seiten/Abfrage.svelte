<script>
  import { Hinweis, Knopf } from "@oepnvnet/style";
  import Auswahl from "../lib/Auswahl.svelte";
  import Auswerten from "../lib/Auswerten.svelte";
  import Laden from "../lib/Laden.svelte";
  import { leseAuswahl, serverAuswahl } from "../lib/auswahl.js";
  import { hole, holeEinmal } from "../lib/daten.js";
  import { setze, weg } from "../lib/weg.svelte.js";
  import { fenster } from "../lib/zeit.js";
  import { abfrage, alsCsv, csvName, offeneBedingung, vorlageWerte } from "./abfrage/abfrage.js";

  /**
   * Abfrage: eine Kennzahl, aufgeteilt nach bis zu drei Dimensionen, für Zeitraum und Bedingungen der Auswahl.
   * Die Frage steht ganz in der Adresse; die Antwort kommt, sobald sie sich ändert. Vorlagen setzen eine Frage.
   */
  const verzeichnis = () => holeEinmal("/erkunden/verzeichnis");
  let bedingung = $state("bahnhof");
  let sqlOffen = $state(false);

  $effect(() => { document.title = "Abfrage | oepnv.net"; });

  function frageFuer(a) {
    return async () => {
      const mitFenster = !a.von && (await fenster({}, holeEinmal));
      return (a.von ? holeEinmal : hole)("/editor/abfrage", abfrage(a, serverAuswahl(a, mitFenster)));
    };
  }

  function nimmVorlage(v) {
    setze(vorlageWerte(v));
    const offen = offeneBedingung(v);
    if (offen) bedingung = offen;
  }

  function lade(a) {
    const l = document.createElement("a");
    l.href = URL.createObjectURL(new Blob([alsCsv(a)], { type: "text/csv;charset=utf-8" }));
    l.download = csvName(a);
    l.click();
    setTimeout(() => URL.revokeObjectURL(l.href), 1000);
  }
</script>

<Auswerten />

<Laden frage={verzeichnis} zeilen={4}>
  {#snippet children(vz)}
    {@const auswahl = leseAuswahl(weg.frage, { dimensionen: vz.dimensionen.map((d) => d.schluessel), kennzahlen: vz.kennzahlen.map((k) => k.schluessel) })}
    <Auswahl verzeichnis={vz} {auswahl} je bind:bedingung />

    <div class="vorlagen" aria-label="Vorlagen">
      {#each vz.vorlagen ?? [] as v (v.schluessel)}
        <Knopf art="text" title={v.beispiel} onclick={() => nimmVorlage(v)}>{v.titel}</Knopf>
      {/each}
    </div>

    <Laden frage={frageFuer(auswahl)} zeilen={6}>
      {#snippet children(a)}
        <div class="lauf antwort">
          <h1>{a.kernsatz}</h1>
          <!-- Hinweise zu schraffierten Zellen gelten erst, wenn die Antwort gezeichnet wird (style needs) -->
          {#each (a.hinweise ?? []).filter((h) => !h.includes("schraffiert")) as h}<Hinweis art="vorsicht">{h}</Hinweis>{/each}
          <div class="wahlzeile">
            <Knopf art="zweit" onclick={() => lade(a)}>CSV herunterladen</Knopf>
            <Knopf art="text" aria-expanded={sqlOffen} onclick={() => (sqlOffen = !sqlOffen)}>{sqlOffen ? "SQL ausblenden" : "SQL zeigen"}</Knopf>
          </div>
          {#if sqlOffen}<pre class="sql">{a.sql}</pre>{/if}
          <h2>So wurde gerechnet</h2>
          <p class="lesen"><b>{a.kennzahl.name}:</b> {a.kennzahl.erklaerung}{#if a.kennzahl.schluessel === "puenktlichkeit"}{" "}Toleranz {a.toleranz_min} Minuten.{/if}</p>
          {#each a.dimensionen ?? [] as d (d.schluessel)}<p class="lesen"><b>{d.name}:</b> {d.erklaerung}</p>{/each}
          <p class="lesen">Jede Zeile der Aufzeichnung ist ein Halt einer Fahrt. Ausgefallene und ausgelassene Halte zählen als unpünktlich; Fahrten ohne Echtzeit zählen nur bei der Zahl der Halte und beim Anteil mit Echtzeit.</p>
        </div>
      {/snippet}
    </Laden>
  {/snippet}
</Laden>

<style>
  .vorlagen { display: flex; flex-wrap: wrap; gap: 0 var(--a-3); margin: calc(-1 * var(--a-4)) 0 var(--a-6) -6px; }
  .antwort { max-width: 860px; }
  h1 { font-size: var(--t-abschnitt); line-height: 1.3; letter-spacing: -.01em; }
  .antwort :global(h2) { font-size: var(--t-abschnitt); line-height: 1.3; letter-spacing: -.01em; }
  .sql { max-height: 320px; overflow: auto; padding: var(--a-4); border-radius: var(--r-ebene); background: var(--flaeche);
    font-size: var(--t-klein); line-height: 1.5; white-space: pre-wrap; word-break: break-word; }
</style>
