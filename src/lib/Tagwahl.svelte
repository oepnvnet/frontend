<script lang="ts">
  import { Datumswahl, Wahl } from "@oepnvnet/style";
  import { holeEinmal } from "./daten.ts";
  import { setze, weg } from "./weg.svelte.ts";
  import { BEGINN, ersterTag, gewaehlterTag, tag, tagGewaehlt, tagImSatz, tagKommt } from "./zeit.ts";

  /**
   * Wählt den Tag, um den es auf der Seite geht: gestern, heute (die letzten 24 Stunden) oder ein Datum aus dem
   * Kalender daneben, frühestens der erste mit Daten. Nennt die Adresse einen Tag, der noch kommt, sagt eine Zeile, dass die Seite heute zeigt. Der Tag steht in der Adresse; „Heute“ ist die Vorgabe und steht nicht darin.
   */
  let beginn = $state(BEGINN);
  $effect(() => { ersterTag(holeEinmal).then((t) => (beginn = t)); });

  const OPTIONEN = [{ wert: "gestern", name: "Gestern" }, { wert: "heute", name: "Heute" }];

  const gewaehlt = $derived(gewaehlterTag(weg.frage));
  const art = $derived(!tagGewaehlt(weg.frage) ? "heute" : gewaehlt === tag(-1) ? "gestern" : "datum");

  // „Der 5. Januar 2027 kommt erst noch.“
  const kommt = $derived(tagKommt(weg.frage) ? `${tagImSatz(weg.frage.tag as string).replace(/^Am/, "Der")} kommt erst noch. Hier siehst du heute.` : "");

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
    <Datumswahl name="" wert={art === "datum" ? gewaehlt : ""} min={beginn} max={tag(0)} platzhalter="Datum" onwahl={nimmDatum} />
  </div>
</div>
{#if kommt}<p class="kommt" role="status">{kommt}</p>{/if}

<style>
  .tagwahl { flex-wrap: nowrap; }
  .kommt { flex-basis: 100%; margin-top: var(--a-2); font-size: var(--t-klein); color: var(--tinte-2); }
  .datum { flex: 0 1 188px; min-width: 0; }
</style>
