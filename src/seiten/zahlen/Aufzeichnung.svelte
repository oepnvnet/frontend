<script lang="ts">
  import { Zaehler } from "@oepnvnet/style";
  import { untrack } from "svelte";
  import { basisAus, basisNachLive, kopf, zaehle } from "./aufzeichnung.ts";
  import { holeLive } from "./fragen.ts";
  import type { Startzahlen } from "../../lib/antworten.ts";

  interface Props {
    stand: Startzahlen;
  }

  /**
   * Wie groß die Aufzeichnung ist, als Aussage der Seite: der Zähler aus @oepnvnet/style, groß, jede Ziffer in einem
   * festen Fach. Er läuft mit der gemessenen Rate von selbst weiter und nie zurück; jede Minute kommt eine frische
   * Zählung, solange die Seite sichtbar ist. stand: Antwort von GET /start/zahlen.
   */
  let { stand }: Props = $props();

  const FRISCH = 60_000;

  // Der Stand gibt nur den Anfang vor; danach folgt der Zähler den frischen Zählungen (Uhr: Date.now wie im Zähler)
  let basis = $state(untrack(() => basisAus(stand, Date.now())));
  const k = $derived(kopf(stand));

  async function auffrischen() {
    if (document.hidden) return;
    try {
      const live = await holeLive();
      const jetzt = Date.now();
      basis = basisNachLive(live, jetzt, zaehle(basis, jetzt));
    } catch {
      // Die nächste Minute versucht es erneut; bis dahin zählt der Zähler mit der alten Rate weiter
    }
  }

  // Jede Minute und beim Zurückkehren in den Reiter eine frische Zählung
  $effect(() => {
    const frisch = setInterval(auffrischen, FRISCH);
    auffrischen();
    document.addEventListener("visibilitychange", auffrischen);
    return () => { clearInterval(frisch); document.removeEventListener("visibilitychange", auffrischen); };
  });
</script>

<h1>
  <span class="zahl"><Zaehler wert={basis.zeilen} rate={basis.rate} zeit={basis.t0} takt={FRISCH} groesse="gross" /></span>
  <span class="rest">Angaben gesammelt seit dem {k.seit}.</span>
</h1>
{#if k.satz.length}
  <p class="lesen">{#each k.satz as [text, fett]}{#if fett}<b>{text}</b>{:else}{text}{/if}{/each}</p>
{/if}

<style>
  h1 { max-width: 17em; }
  .zahl, .rest { display: block; }
  h1 + .lesen { margin-top: var(--a-4); }
</style>
