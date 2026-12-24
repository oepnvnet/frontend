<script lang="ts" generics="T">
  import { Geruest, Knopf, Leer } from "@oepnvnet/style";
  import { untrack, type Snippet } from "svelte";
  import { ladend } from "./ladend.svelte.ts";

  interface Props {
    frage: (signal: AbortSignal) => T | Promise<T>;
    zeilen?: number;
    children?: Snippet<[T]>;
  }

  /**
   * Zeigt Daten, sobald sie da sind. `frage`: eine Funktion, die ein Versprechen liefert; liest sie Zustand,
   * lädt der Baustein bei jeder Änderung neu. `signal` bricht ab, wenn die Antwort niemand mehr braucht. Solange es lädt, bleibt das Bisherige stehen, und dauert es länger, läuft
   * oben auf der Seite die Ladelinie (ladend.neu); deshalb gehört alles, was der Inhalt sagt, in die Antwort. Ein Gerüst kommt
   * erst, wenn es länger als 300 ms dauert und noch nichts da ist. `zeilen`: Höhe des Gerüsts.
   * Inhalt: {#snippet children(daten)}. Ein Fehler steht als Satz mit „Noch einmal versuchen“.
   */
  let { frage, zeilen = 3, children }: Props = $props();

  let daten = $state<T>();
  let fehler = $state<Error | null>(null);
  let langsam = $state(false);
  let versuch = $state(0);

  // Wartet dieser Teil auf seine ersten Daten, zählt er in `ladend`; mit Daten oder Fehler nicht mehr
  let wartet = false;
  const warte = (ja: boolean) => {
    if (ja === wartet) return;
    wartet = ja;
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

{#if fehler}
  <Leer titel={fehler.message} fehler>
    {#snippet aktion()}<Knopf art="zweit" onclick={() => versuch++}>Noch einmal versuchen</Knopf>{/snippet}
  </Leer>
{:else if daten !== undefined}
  {@render children?.(daten as T)}
{:else if langsam}
  <Geruest {zeilen} />
{/if}
