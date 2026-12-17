<script>
  import { Geruest, Knopf, Leer } from "@oepnvnet/style";

  /**
   * Zeigt Daten, sobald sie da sind. `frage`: eine Funktion, die ein Versprechen liefert; liest sie Zustand,
   * lädt der Baustein bei jeder Änderung neu. Solange es lädt, bleibt das Bisherige stehen; ein Gerüst kommt
   * erst, wenn es länger als 300 ms dauert und noch nichts da ist. `zeilen`: Höhe des Gerüsts.
   * Inhalt: {#snippet children(daten)}. Ein Fehler steht als Satz mit „Erneut versuchen“.
   */
  let { frage, zeilen = 3, children } = $props();

  let daten = $state();
  let fehler = $state(null);
  let langsam = $state(false);
  let versuch = $state(0);

  $effect(() => {
    versuch;
    let aktuell = true;
    const uhr = setTimeout(() => { if (aktuell) langsam = true; }, 300);
    fehler = null;
    // frage läuft hier im Effekt, damit der Zustand, den sie liest, ein neues Laden auslöst
    let antwort;
    try { antwort = Promise.resolve(frage()); } catch (e) { antwort = Promise.reject(e); }
    antwort.then(
      (d) => { if (aktuell) { daten = d; langsam = false; } },
      (e) => { if (aktuell && e.name !== "AbortError") { fehler = e; daten = undefined; langsam = false; } },
    ).finally(() => clearTimeout(uhr));
    return () => { aktuell = false; clearTimeout(uhr); };
  });
</script>

{#if fehler}
  <Leer titel={fehler.message} fehler>
    {#snippet aktion()}<Knopf art="zweit" onclick={() => versuch++}>Erneut versuchen</Knopf>{/snippet}
  </Leer>
{:else if daten !== undefined}
  {@render children?.(daten)}
{:else if langsam}
  <Geruest {zeilen} />
{/if}
