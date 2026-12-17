<script>
  import { Balkenliste, Hinweis, Knopf, Kreuztabelle } from "@oepnvnet/style";
  import Auswahl from "../../lib/Auswahl.svelte";
  import Laden from "../../lib/Laden.svelte";
  import { leseAuswahl, serverAuswahl } from "../../lib/auswahl.js";
  import { hole, holeEinmal } from "../../lib/daten.js";
  import { setze, weg } from "../../lib/weg.svelte.js";
  import { fenster } from "../../lib/zeit.js";
  import { abfrage, alsCsv, csvName, gezeichnet, pivotFrage, vorlageWerte } from "./abfrage.js";

  /**
   * Abfrage mit geladenem Verzeichnis (vz): zuerst die Antwort, darunter die Auswahl in einer Zeile mit der Aufteilung,
   * die Vorlagen und was die Antwort mitbringt. Die Frage steht ganz in der Adresse.
   */
  let { vz } = $props();

  let sqlOffen = $state(false);
  const auswahl = $derived(leseAuswahl(weg.frage, { dimensionen: vz.dimensionen.map((d) => d.schluessel), kennzahlen: vz.kennzahlen.map((k) => k.schluessel) }));

  // Eine Frage je Auswahl; Antwort oben und Rest unten bekommen dieselbe Antwort
  const frage = $derived.by(() => {
    const a = auswahl;
    let antwort;
    return () => (antwort ??= (async () => {
      const mitFenster = !a.von && (await fenster({}, holeEinmal));
      return (a.von ? holeEinmal : hole)("/editor/abfrage", abfrage(a, serverAuswahl(a, mitFenster)));
    })());
  });

  function speichere(text, name) {
    const l = document.createElement("a");
    l.href = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
    l.download = name;
    l.click();
    setTimeout(() => URL.revokeObjectURL(l.href), 1000);
  }
  const lade = (a) => speichere(alsCsv(a), csvName(a));

  // Vorsummierte Zahlen je Wert (/erkunden/pivot): Halte, pünktliche, ausgefallene, für eigene Auswertungen
  let pivotLaedt = $state(false);
  let pivotFehler = $state("");
  async function ladePivot() {
    pivotLaedt = true;
    pivotFehler = "";
    try {
      const a = auswahl;
      const mitFenster = !a.von && (await fenster({}, holeEinmal));
      const f = pivotFrage(a, serverAuswahl(a, mitFenster), vz.pivot_dimensionen ?? []);
      const text = await hole("/erkunden/pivot", f);
      speichere("\ufeff" + text, `oepnv-net-zahlen-${f.dimensionen.join("-")}-${a.von || "heute"}${a.bis && a.bis !== a.von ? "-" + a.bis : ""}.csv`);
    } catch (e) {
      pivotFehler = e.message;
    } finally {
      pivotLaedt = false;
    }
  }
</script>

<div class="antwort">
  <Laden {frage} zeilen={2}>
    {#snippet children(a)}<h1>{a.kernsatz}</h1>{/snippet}
  </Laden>
</div>

<Auswahl verzeichnis={vz} {auswahl} je />

<div class="vorlagen" aria-label="Vorlagen">
  {#each vz.vorlagen ?? [] as v (v.schluessel)}
    <Knopf art="text" title={v.beispiel} onclick={() => setze(vorlageWerte(v))}>{v.titel}</Knopf>
  {/each}
</div>

<Laden {frage} zeilen={6}>
  {#snippet children(a)}
    {@const bild = gezeichnet(a, weg.frage)}
    <div class="lauf rest">
      <!-- Der Server nennt Zellen mit wenig Daten „schraffiert“; die Tabelle zeigt sie blass, die Liste lässt sie weg -->
      {#if bild?.art === "liste" && bild.zeilen.length}
        <Balkenliste zeilen={bild.zeilen} ordnung="gegeben" bis={bild.bis} menge="Werte" anzahl={12} />
      {:else if bild?.art === "tabelle"}
        <Kreuztabelle zeilen={bild.zeilen} spalten={bild.spalten} werte={bild.werte} ecke={bild.ecke} art={bild.anteil ? "anteil" : "wert"} />
        {#if bild.gekuerzt}<p class="klein">Die {bild.zeilen.length} von {bild.gekuerzt} Werten mit den meisten Halten; alle stehen in der CSV.</p>{/if}
      {/if}
      {#each (a.hinweise ?? []).filter((h) => bild?.art === "tabelle" || !h.includes("schraffiert")).map((h) => h.replace("schraffiert", "blass")) as h}<Hinweis art="vorsicht">{h}</Hinweis>{/each}
      <div class="wahlzeile">
        <Knopf art="zweit" onclick={() => lade(a)}>CSV herunterladen</Knopf>
        <Knopf art="text" laedt={pivotLaedt} onclick={ladePivot}>Vorsummierte Zahlen als CSV</Knopf>
        <Knopf art="text" aria-expanded={sqlOffen} onclick={() => (sqlOffen = !sqlOffen)}>{sqlOffen ? "SQL ausblenden" : "SQL zeigen"}</Knopf>
      </div>
      {#if pivotFehler}<p class="klein" role="alert">{pivotFehler}</p>{/if}
      {#if sqlOffen}<pre class="sql">{a.sql}</pre>{/if}
      <h2>So wurde gerechnet</h2>
      <p class="lesen"><b>{a.kennzahl.name}:</b> {a.kennzahl.erklaerung}{#if a.kennzahl.schluessel === "puenktlichkeit"}{" "}Toleranz {a.toleranz_min} Minuten.{/if}</p>
      {#each a.dimensionen ?? [] as d (d.schluessel)}<p class="lesen"><b>{d.name}:</b> {d.erklaerung}</p>{/each}
      <p class="lesen">Jede Zeile der Aufzeichnung ist ein Halt einer Fahrt. Ausgefallene und ausgelassene Halte zählen als unpünktlich; Fahrten ohne Echtzeit zählen nur bei der Zahl der Halte und beim Anteil mit Echtzeit.</p>
    </div>
  {/snippet}
</Laden>

<style>
  /* Die Antwort hat ihre Höhe, bevor sie da ist */
  .antwort { min-height: calc(3 * 1.3 * var(--t-ueberschrift)); max-width: 860px; }
  .antwort :global(h1) { font-size: var(--t-ueberschrift); line-height: 1.3; letter-spacing: -.02em; }
  .vorlagen { display: flex; flex-wrap: wrap; gap: 0 var(--a-3); margin: 0 0 var(--a-6) -6px; }
  .rest { max-width: 860px; }
  .klein { font-size: var(--t-klein); color: var(--tinte-2); }
  .rest :global(h2) { font-size: var(--t-abschnitt); line-height: 1.3; letter-spacing: -.01em; }
  .sql { max-height: 320px; overflow: auto; padding: var(--a-4); border-radius: var(--r-ebene); background: var(--flaeche);
    font-size: var(--t-klein); line-height: 1.5; white-space: pre-wrap; word-break: break-word; }
</style>
