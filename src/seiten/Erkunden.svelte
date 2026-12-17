<script>
  import { Deutschlandkarte, Hinweis, Tagesverlauf } from "@oepnvnet/style";
  import Auswahl from "../lib/Auswahl.svelte";
  import Auswerten from "../lib/Auswerten.svelte";
  import Laden from "../lib/Laden.svelte";
  import { einTag, leseAuswahl, mitWert, serverAuswahl } from "../lib/auswahl.js";
  import { hole, holeEinmal } from "../lib/daten.js";
  import { setze, weg } from "../lib/weg.svelte.js";
  import { fenster } from "../lib/zeit.js";
  import { stunden } from "./ort/kopf.js";
  import { gleisPasst, gleisSatz, kartenOrte, kopfsatz, nebensatz } from "./erkunden/erkunden.js";

  /**
   * Erkunden: eine Kennzahl für einen frei gewählten Ausschnitt aus Zeitraum und Bedingungen, mit ihrem Verlauf, den
   * Bahnhöfen auf der Karte und den Gleiswechseln. Ein Klick auf einen Bahnhof nimmt ihn als Bedingung.
   */
  const KACHELN = ["puenktlichkeit", "mittel", "ausfall", "halte", "echtzeitanteil", "p90"];

  const verzeichnis = () => holeEinmal("/erkunden/verzeichnis");

  $effect(() => { document.title = "Erkunden | oepnv.net"; });

  // Laden ruft die Frage erst nach einem Takt; deshalb liest sie die Auswahl hier, und jede Änderung ergibt eine neue Frage
  function frageFuer(a) {
    return async () => {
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
      return { a, d, orte: kartenOrte(karte), gleis: gleisSatz(gleis, bahnhof), mitFenster };
    };
  }
</script>

<Auswerten />

<Laden frage={verzeichnis} zeilen={4}>
  {#snippet children(vz)}
    {@const auswahl = leseAuswahl(weg.frage, { dimensionen: vz.dimensionen.map((d) => d.schluessel), kennzahlen: vz.kennzahlen.map((k) => k.schluessel) })}
    <Auswahl verzeichnis={vz} {auswahl} />
      <Laden frage={frageFuer(auswahl)} zeilen={6}>
        {#snippet children({ a, d, orte, gleis })}
          {@const kopf = kopfsatz(d, a.kennzahl, a.toleranz)}
          <div class="erkunden" class:ohneKarte={!orte.length}>
            <div class="lauf">
              {#if kopf}
                <h1>{kopf.vorne}<span class={kopf.stufe}>{kopf.zahl}</span>{kopf.hinten}</h1>
                <p class="lesen">{#each nebensatz(d, a.kennzahl) as [t, fett]}{#if fett}<b>{t}</b>{:else}{t}{/if}{/each}</p>
              {:else}
                <h1>In diesem Ausschnitt gibt es keine Halte mit Echtzeit.</h1>
                <p class="lesen">Einen längeren Zeitraum wählen oder eine Bedingung entfernen.</p>
              {/if}
              {#each d.hinweise ?? [] as h}<Hinweis art="vorsicht">{h}</Hinweis>{/each}

              {#if kopf && a.kennzahl === "puenktlichkeit" && einTag(a) && d.verlauf_stufe === "stunde"}
                {@const werte = stunden(d.verlauf, a.von || null)}
                <h2>Stunde für Stunde</h2>
                <Tagesverlauf werte={werte.map((w) => (w.leer ? null : { anteil: w.anteil, last: w.last }))} ab={werte[0]?.stunde ?? 0} />
              {/if}

              {#if gleis}
                <h2>Gleiswechsel</h2>
                <p class="lesen">{gleis}</p>
              {/if}
            </div>
            {#if orte.length}
              <div class="karte">
                <Deutschlandkarte {orte} onwahl={(o) => setze(mitWert(weg.frage, "bahnhof", "ist", o.name))} />
              </div>
            {/if}
          </div>
        {/snippet}
      </Laden>
  {/snippet}
</Laden>

<style>
  .erkunden { display: grid; grid-template-columns: minmax(0, 7fr) minmax(0, 5fr); gap: var(--a-8); align-items: start; }
  .erkunden.ohneKarte { grid-template-columns: minmax(0, 1fr); }
  h1 { max-width: 17em; }
  .lauf :global(h2) { font-size: var(--t-abschnitt); line-height: 1.3; letter-spacing: -.01em; }
  @media (max-width: 860px) {
    .erkunden { grid-template-columns: minmax(0, 1fr); gap: var(--a-7); }
  }
</style>
