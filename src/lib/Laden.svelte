<script lang="ts" generics="T">
  import { Geruest, Knopf, Leer } from "@oepnvnet/style";
  import { untrack, type Snippet } from "svelte";
  import { ladend } from "./ladend.svelte.ts";

  interface Props {
    frage: (signal: AbortSignal) => T | Promise<T>;
    zeilen?: number;
    wartet?: boolean;
    da?: boolean;
    platz?: Snippet;
    children?: Snippet<[T]>;
  }

  /**
   * Zeigt Daten, sobald sie da sind. `frage`: eine Funktion, die ein Versprechen liefert; liest sie Zustand,
   * lädt der Baustein bei jeder Änderung neu. `signal` bricht ab, wenn die Antwort niemand mehr braucht. Solange es lädt, bleibt das Bisherige stehen, und dauert es länger, läuft
   * oben auf der Seite die Ladelinie (ladend.neu); deshalb gehört alles, was der Inhalt sagt, in die Antwort. Ein Gerüst kommt
   * erst, wenn es länger als 300 ms dauert und noch nichts da ist. `zeilen`: Höhe des Gerüsts.
   * Stehen mehrere Teile untereinander, erscheinen sie von oben nach unten, damit keiner die unter ihm schiebt: `da` (bind:)
   * wird wahr, sobald dieser Teil steht, und `wartet` hält den nächsten so lange zurück. Er lädt trotzdem schon.
   * Weiß die Seite vorher, wie groß der Inhalt wird, zeichnet sie ihn mit {#snippet platz()} ohne Daten: unsichtbar hält er
   * die Höhe frei, das Gerüst liegt darüber, und ein Fehler steht an derselben Stelle.
   * Inhalt: {#snippet children(daten)}. Ein Fehler steht als Satz mit „Noch einmal versuchen“.
   */
  let { frage, zeilen = 3, wartet = false, da = $bindable(false), platz, children }: Props = $props();

  let daten = $state<T>();
  let fehler = $state<Error | null>(null);
  let langsam = $state(false);
  let versuch = $state(0);

  // Wer einmal steht, bleibt da, auch wenn jemand es nach einem Fehler noch einmal versucht
  $effect(() => { if (!wartet && (daten !== undefined || fehler)) da = true; });

  // Wartet dieser Teil auf seine ersten Daten, zählt er in `ladend`; mit Daten oder Fehler nicht mehr
  let zaehlt = false;
  const warte = (ja: boolean) => {
    if (ja === zaehlt) return;
    zaehlt = ja;
    // untrack: ladend.n zu lesen machte jedes Laden auf der Seite von jedem anderen abhängig
    untrack(() => (ladend.n += ja ? 1 : -1));
  };
  $effect(() => () => warte(false));

  // Das Bisherige steht noch, eine neue Antwort lädt länger
  const ersetzt = $derived(langsam && daten !== undefined && !fehler);
  $effect(() => {
    if (!ersetzt) return;
    untrack(() => ladend.neu++);
    return () => { untrack(() => ladend.neu--); };
  });

  $effect(() => {
    versuch;
    let aktuell = true;
    const steuerung = new AbortController();
    // untrack: dass Daten ankommen, darf dieses Laden nicht noch einmal auslösen
    if (untrack(() => daten) === undefined) warte(true);
    const uhr = setTimeout(() => { if (aktuell) langsam = true; }, 300);
    fehler = null;
    // frage läuft hier im Effekt, damit der Zustand, den sie liest, ein neues Laden auslöst
    let antwort: Promise<T>;
    try { antwort = Promise.resolve(frage(steuerung.signal)); } catch (e) { antwort = Promise.reject(e); }
    antwort.then(
      (d) => { if (aktuell) { daten = d; langsam = false; warte(false); } },
      (e) => { if (aktuell && e.name !== "AbortError") { fehler = e; daten = undefined; langsam = false; warte(false); } },
    ).finally(() => clearTimeout(uhr));
    return () => { aktuell = false; clearTimeout(uhr); steuerung.abort(); };
  });
</script>

{#snippet gescheitert(f: Error)}
  <Leer titel={f.message} fehler>
    {#snippet aktion()}<Knopf art="zweit" onclick={() => versuch++}>Noch einmal versuchen</Knopf>{/snippet}
  </Leer>
{/snippet}

{#if platz && (daten === undefined || (wartet && !da))}
  <div class="platz" class:wartet={wartet && !da}>
    <div class="vorab" aria-hidden="true" inert>{@render platz()}</div>
    {#if wartet && !da}<!-- Davor lädt noch etwas -->{:else if fehler}{@render gescheitert(fehler)}{:else if langsam}<Geruest {zeilen} />{/if}
  </div>
{:else if wartet && !da}
  <!-- Davor lädt noch etwas -->
{:else if fehler}
  {@render gescheitert(fehler)}
{:else if daten !== undefined}
  {@render children?.(daten as T)}
{:else if langsam}
  <Geruest {zeilen} />
{/if}

<style>
  .platz { display: grid; }
  .platz > :global(*) { grid-area: 1 / 1; min-width: 0; align-self: start; }
  .vorab { visibility: hidden; }
</style>
