<script lang="ts">
  import { Datumswahl, Wahl } from "@oepnvnet/style";
  import { setze, weg } from "./weg.svelte.ts";
  import { BEGINN, gewaehlterTag, tag, tagGewaehlt } from "./zeit.ts";

  /**
   * Wählt den Tag, um den es auf der Seite geht: gestern, heute (die letzten 24 Stunden) oder ein Datum aus dem
   * Kalender daneben. Der Tag steht in der Adresse; „Heute“ ist die Vorgabe und steht nicht darin.
   */
  const OPTIONEN = [{ wert: "gestern", name: "Gestern" }, { wert: "heute", name: "Heute" }];

  const gewaehlt = $derived(gewaehlterTag(weg.frage));
  const art = $derived(!tagGewaehlt(weg.frage) ? "heute" : gewaehlt === tag(-1) ? "gestern" : "datum");

  function waehle(a: string) {
    if (a === "gestern") setze({ tag: tag(-1) });
    if (a === "heute") setze({ tag: "" });
  }

  // Der heutige Tag aus dem Kalender ist „Heute“
  const nimmDatum = (t: string) => { if (t) setze({ tag: t === tag(0) ? "" : t }); };
</script>

<div class="wahlzeile tagwahl">
  <Wahl optionen={OPTIONEN} wert={art} name="Tag" onwahl={waehle} />
  <div class="datum">
    <Datumswahl name="" wert={art === "datum" ? gewaehlt : ""} min={BEGINN} max={tag(0)} platzhalter="Datum" onwahl={nimmDatum} />
  </div>
</div>

<style>
  .tagwahl { flex-wrap: nowrap; }
  .datum { flex: 0 1 188px; min-width: 0; }
</style>
