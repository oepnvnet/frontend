<script lang="ts">
  import { Knopf, Liste, Zeitfenster } from "@oepnvnet/style";
  import Ortssuche from "../../lib/Ortssuche.svelte";
  import { gestellt, pruefeFelder, TAGESARTEN, type Reisefrage } from "./frage.ts";
  import type { Tagesart } from "../../lib/antworten.ts";

  interface Props {
    frage: Reisefrage;
    onfrage?: (neu: Reisefrage) => void;
  }

  /**
   * Die Frage in einer Zeile: Von, Nach, an welchen Tagen, das Zeitfenster der Abfahrt, und „Prüfen“.
   * frage: was in der Adresse steht ({ von, nach, tage, vonH, bisH }); ändert sie sich, etwa mit Zurück, folgen die Felder.
   * onfrage(neu) kommt mit der geprüften Eingabe in derselben Form. Fehlt etwas, sagt es das Feld selbst, und erst
   * nach „Prüfen“; wer weitertippt, nimmt die Meldung weg.
   */
  let { frage, onfrage }: Props = $props();

  let von = $state("");
  let nach = $state("");
  let tage = $state<Tagesart>("werktag");
  let vonH = $state(6);
  let bisH = $state(9);
  let fehler = $state({ von: "", nach: "" });

  $effect(() => {
    ({ von, nach, tage, vonH, bisH } = frage);
    // Steht in der Adresse zweimal derselbe Ort, sagt es das Feld gleich; Fehlendes meldet erst „Prüfen“
    fehler = gestellt(frage) ? pruefeFelder(frage.von, frage.nach) : { von: "", nach: "" };
  });

  const id = $props.id();

  function absenden(e: SubmitEvent) {
    e.preventDefault();
    fehler = pruefeFelder(von, nach);
    if (fehler.von || fehler.nach) return;
    onfrage?.({ von: von.trim(), nach: nach.trim(), tage, vonH, bisH });
  }
</script>

<form class="frage" onsubmit={absenden} autocomplete="off" novalidate>
  <div class="ort">
    <label class="name" for="{id}-von">Von</label>
    <Ortssuche bind:wert={von} id="{id}-von" name="Von" platzhalter="Bahnhof oder Haltestelle" fehler={fehler.von}
      oninput={() => (fehler.von = "")} />
  </div>
  <div class="ort">
    <label class="name" for="{id}-nach">Nach</label>
    <Ortssuche bind:wert={nach} id="{id}-nach" name="Nach" platzhalter="Bahnhof oder Haltestelle" fehler={fehler.nach}
      oninput={() => (fehler.nach = "")} />
  </div>
  <Liste name="Wann" optionen={TAGESARTEN} bind:wert={tage} />
  <Zeitfenster name="Abfahrt" von={vonH} bis={bisH} onaendern={(z) => { vonH = z.von; bisH = z.bis; }} />
  <Knopf type="submit">Prüfen</Knopf>
</form>

<style>
  /* Unter der Zeile bleibt Platz für eine Meldung an einem Feld; sie liegt dort, ohne etwas zu schieben */
  .frage { display: grid; grid-template-columns: minmax(0, 3fr) minmax(0, 3fr) minmax(0, 2fr) minmax(0, 2fr) auto; gap: var(--a-4);
    align-items: end; max-width: 1040px; padding-bottom: var(--a-5); }
  /* Beschriftung wie bei Feld und Liste, damit alle Felder auf einer Linie stehen */
  .ort { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--a-1); min-width: 0; }
  .name { font-size: var(--t-klein); line-height: 20px; font-weight: 500; color: var(--tinte-2); }

  @media (max-width: 860px) {
    .frage { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); row-gap: var(--a-4); }
    .frage > :global(:last-child) { justify-self: start; }
    /* Stehen die Felder untereinander, macht eine Meldung sich Platz (zwei Zeilen), statt die nächste Beschriftung zu verdecken */
    .ort:has(:global([aria-invalid="true"])) { padding-bottom: 40px; }
  }
  @media (max-width: 560px) {
    .frage { grid-template-columns: minmax(0, 1fr); }
    .frage > :global(:last-child) { justify-self: stretch; }
  }
</style>
