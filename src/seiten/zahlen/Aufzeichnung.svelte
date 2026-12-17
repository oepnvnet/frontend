<script>
  import { untrack } from "svelte";
  import { zahl } from "../../lib/zeit.js";
  import { basisAus, basisNachLive, kopf, zaehle } from "./aufzeichnung.js";
  import { holeLive } from "./fragen.js";

  /**
   * Wie groß die Aufzeichnung ist. Die Zahl der Datenpunkte läuft jede Sekunde mit der gemessenen Rate weiter und
   * holt sich jede Minute eine frische Zählung, solange die Seite sichtbar ist. Wer weniger Bewegung eingestellt hat,
   * sieht die Zahl nur bei jeder frischen Zählung springen. stand: Antwort von GET /start/zahlen.
   */
  let { stand } = $props();

  const TAKT = 1000;
  const FRISCH = 60_000;

  // Der Stand gibt nur den Anfang vor; danach folgt der Zähler den frischen Zählungen
  const anfang = untrack(() => basisAus(stand, performance.now()));
  let basis = $state(anfang);
  let gezeigt = $state(zaehle(anfang, performance.now()));
  const k = $derived(kopf(stand, basis.rate));

  function weiter() {
    gezeigt = zaehle(basis, performance.now(), gezeigt);
  }

  async function auffrischen() {
    if (document.hidden) return;
    try {
      const live = await holeLive();
      basis = basisNachLive(live, performance.now(), gezeigt);
      weiter();
    } catch {
      // Der nächste Takt versucht es erneut; bis dahin zählt die Anzeige mit der alten Rate weiter
    }
  }

  $effect(() => {
    const ruhig = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const takt = ruhig ? 0 : setInterval(weiter, TAKT);
    const frisch = setInterval(auffrischen, FRISCH);
    auffrischen();
    return () => { clearInterval(takt); clearInterval(frisch); };
  });
</script>

<h1>{zahl(gezeigt)} Datenpunkte seit dem {k.seit}.</h1>
{#if k.satz.length}
  <p class="lesen">{#each k.satz as [text, fett]}{#if fett}<b>{text}</b>{:else}{text}{/if}{/each}</p>
{/if}

<style>
  h1 { max-width: 17em; }
  h1 + .lesen { margin-top: var(--a-4); }
</style>
