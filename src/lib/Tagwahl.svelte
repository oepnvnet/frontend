<script>
  import { Feld, Wahl } from "@oepnvnet/style";
  import { setze, weg } from "./weg.svelte.js";
  import { gewaehlterTag, tag, tagGewaehlt } from "./zeit.js";

  /**
   * Wählt den Tag, um den es auf der Seite geht: gestern, heute (die letzten 24 Stunden) oder ein Datum.
   * Der Tag steht in der Adresse; „Heute“ ist die Vorgabe und steht nicht darin, ein Tag steht als Datum.
   */

  const OPTIONEN = [{ wert: "gestern", name: "Gestern" }, { wert: "heute", name: "Heute" }, { wert: "datum", name: "Datum" }];

  const gewaehlt = $derived(gewaehlterTag(weg.frage));
  let datumOffen = $state(false);
  const art = $derived(datumOffen ? "datum" : !tagGewaehlt(weg.frage) ? "heute" : gewaehlt === tag(-1) ? "gestern" : "datum");

  function waehle(a) {
    datumOffen = a === "datum";
    if (a === "gestern") setze({ tag: tag(-1) });
    if (a === "heute") setze({ tag: "" });
  }
</script>

<div class="wahlzeile">
  <Wahl optionen={OPTIONEN} wert={art} name="Tag" onwahl={waehle} />
  {#if art === "datum"}
    <div class="datum">
      <Feld name="Datum" type="date" wert={gewaehlt} max={tag(0)} oninput={(e) => e.target.value && setze({ tag: e.target.value })} />
    </div>
  {/if}
</div>

<style>
  .datum { width: 180px; }
</style>
