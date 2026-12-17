<script>
  import { Hinweis, Knopf, Liste } from "@oepnvnet/style";
  import Ortssuche from "../../lib/Ortssuche.svelte";
  import { fenster, pruefe, TAGESARTEN } from "./frage.js";

  /**
   * Die Frage in einer Zeile: Von, Nach, an welchen Tagen, in welchem Zeitfenster, und „Prüfen“.
   * frage: was in der Adresse steht ({ von, nach, tage, vonH, bisH }); ändert sie sich, etwa mit Zurück, folgen die Felder.
   * onfrage(neu) kommt mit der geprüften Eingabe in derselben Form.
   */
  let { frage, onfrage } = $props();

  let von = $state("");
  let nach = $state("");
  let tage = $state("werktag");
  let zeit = $state("6-9");
  let meldung = $state("");

  $effect(() => {
    ({ von, nach, tage } = frage);
    zeit = `${frage.vonH}-${frage.bisH}`;
    meldung = "";
  });

  const zeiten = $derived(fenster(frage.vonH, frage.bisH));
  const id = $props.id();

  function absenden(e) {
    e.preventDefault();
    meldung = pruefe(von, nach);
    if (meldung) return;
    const [vonH, bisH] = zeit.split("-").map(Number);
    onfrage?.({ von: von.trim(), nach: nach.trim(), tage, vonH, bisH });
  }
</script>

<form class="frage" onsubmit={absenden} autocomplete="off" novalidate>
  <div class="ort">
    <label class="name" for="{id}-von">Von</label>
    <Ortssuche bind:wert={von} id="{id}-von" name="Von" platzhalter="Bahnhof oder Haltestelle" />
  </div>
  <div class="ort">
    <label class="name" for="{id}-nach">Nach</label>
    <Ortssuche bind:wert={nach} id="{id}-nach" name="Nach" platzhalter="Bahnhof oder Haltestelle" />
  </div>
  <Liste name="Wann" optionen={TAGESARTEN} bind:wert={tage} />
  <Liste name="Abfahrt" optionen={zeiten} bind:wert={zeit} />
  <Knopf type="submit">Prüfen</Knopf>
</form>
{#if meldung}<div class="meldung"><Hinweis art="fehler">{meldung}</Hinweis></div>{/if}

<style>
  .frage { display: grid; grid-template-columns: minmax(0, 3fr) minmax(0, 3fr) minmax(0, 2fr) minmax(0, 2fr) auto; gap: var(--a-4); align-items: end; max-width: 1040px; }
  /* Beschriftung wie bei Feld und Liste, damit alle Felder auf einer Linie stehen */
  .ort { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--a-1); min-width: 0; }
  .name { font-size: var(--t-klein); line-height: 20px; font-weight: 500; color: var(--tinte-2); }
  .meldung { margin-top: var(--a-3); }

  @media (max-width: 860px) {
    .frage { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); }
    .frage > :global(:last-child) { justify-self: start; }
  }
  @media (max-width: 560px) {
    .frage { grid-template-columns: minmax(0, 1fr); }
    .frage > :global(:last-child) { justify-self: stretch; }
  }
</style>
