<script lang="ts">
  import { Knopf, Leer, Liste, Rundknopf, Verweis, Wahl, ZehnPunkte, Zurueck } from "@oepnvnet/style";
  import Laden from "../lib/Laden.svelte";
  import Tagwahl from "../lib/Tagwahl.svelte";
  import { hole, holeEinmal } from "../lib/daten.ts";
  import { pfad, setze, weg } from "../lib/weg.svelte.ts";
  import { fenster, gewaehlterTag, tag as tagVon, tagGewaehlt } from "../lib/zeit.ts";
  import Platz from "../lib/Platz.svelte";
  import Bahnhof from "./ort/Bahnhof.svelte";
  import Linien from "./ort/Linien.svelte";
  import Anzeige from "./ort/Anzeige.svelte";
  import SoGerechnet from "../lib/SoGerechnet.svelte";
  import Stundenwahl from "./ort/Stundenwahl.svelte";
  import Tafel from "./ort/Tafel.svelte";
  import { holeOrt } from "./ort/fragen.ts";
  import { ersteStunde, laengsterKopf, LAENGSTER_SATZ, stunden, stundeInDeutschland, tafelHalt, tafelstunden, tagMitten } from "./ort/kopf.ts";
  import type { Tafelwahl, Verkehrswahl } from "./ort/tafel.ts";

  /**
   * Ein Ort an einem Tag: wie pünktlich, Stunde für Stunde, die Tafel, der Weg zum Gleis und die Anschlüsse.
   * Der Ort ist eine Stadt (von der Karte) oder ein Bahnhof (aus der Suche). Bei einer Stadt zeigt die Tafel einen
   * ihrer Bahnhöfe, den größten oder den aus `?halt=`. Die Tafel folgt dem Fahrplan: heute beginnt sie mit der laufenden
   * Stunde, auch wenn von ihr noch nichts ausgewertet ist. Was sie zeigt (Ankunft, Bus und Tram), steht in der Adresse.
   */

  const ort = $derived(weg.teile[0]);
  const tag = $derived(gewaehlterTag(weg.frage));
  const heute = $derived(tag === tagVon(0));
  // Ein vergangener Tag ändert sich nicht mehr; seine Antworten gelten für die ganze Sitzung
  const lies = $derived(heute ? hole : holeEinmal);
  const zurueck = $derived(pfad("ueberblick", { tag: weg.frage.tag }));

  let bahnhofDa = $state(false);

  // Die Tafel im Vollbild, nur für heute: sie zeigt, was ab jetzt fährt
  let vollbild = $state(false);
  const ARTEN: { wert: Tafelwahl["art"]; name: string }[] = [{ wert: "ab", name: "Abfahrt" }, { wert: "an", name: "Ankunft" }];
  const VERKEHRE: { wert: Verkehrswahl; name: string }[] = [{ wert: "zuege", name: "Züge" }, { wert: "strasse", name: "Bus und Tram" }, { wert: "alle", name: "Alle" }];
  const art = $derived(weg.frage.tafel === "an" ? "an" : "ab");
  // Wo Züge und Busse halten, zeigt die Tafel zuerst die Züge
  const verkehr = $derived(VERKEHRE.find((v) => v.wert === weg.frage.verkehr)?.wert ?? "zuege");

  // Laden ruft die Frage erst nach einem Takt; jede Frage liest ihre Werte hier, damit eine Änderung neu lädt
  // Ohne Tag in der Adresse: die letzten 24 Stunden, sobald der Server sie kennt, sonst der laufende Kalendertag
  const frageOrt = $derived.by(() => {
    const l = lies, o = ort, t = tag, f = weg.frage;
    return async () => holeOrt(l, o, t, await fenster(f, holeEinmal));
  });

  $effect(() => {
    const wann = tagGewaehlt(weg.frage) ? "am " + new Date(tag + "T12:00:00Z").toLocaleDateString("de-DE", { day: "numeric", month: "long", timeZone: "UTC" }) : "heute";
    document.title = `${ort}: Pünktlichkeit ${wann} | oepnv.net`;
  });
</script>

<div class="zwei ort">
  <div class="oben">
    <Zurueck href={zurueck}>Deutschland</Zurueck>
    <Tagwahl />
  </div>
</div>

<Laden frage={frageOrt} zeilen={4}>
  {#snippet children({ tag: t, fenster: rollend, d, k, bekannt, aehnlich, stadt, bahnhoefe })}
    {@const istHeute = t === tagVon(0)}
    {@const werte = stunden(d.verlauf, t, rollend ? tafelstunden() : undefined)}
    {@const erste = ersteStunde(weg.frage, werte, { heute: istHeute, stundeJetzt: stundeInDeutschland() })}
    {@const halt = tafelHalt(bahnhoefe, weg.frage.halt)}
    {@const beides = !k.leer && k.bahn && k.strasse}
    {@const liest = istHeute ? hole : holeEinmal}
    {#snippet tafel()}
      <div class="tafelteil">
        <Stundenwahl {werte} gewaehlt={erste} onwahl={(i) => setze({ stunde: String(werte[i].stunde) })} />
        {#if stadt && bahnhoefe.length > 1}
          <div class="halt">
            <Liste name="Tafel für" optionen={bahnhoefe.map((b) => ({ wert: b, name: b }))} wert={halt}
              onchange={(e) => setze({ halt: e.currentTarget.value === tafelHalt(bahnhoefe) ? "" : e.currentTarget.value })} />
          </div>
        {/if}
        <div class="wahlzeile">
          <Wahl optionen={ARTEN} wert={art} name="Abfahrt oder Ankunft" onwahl={(w) => setze({ tafel: w })} />
          {#if beides}<Wahl optionen={VERKEHRE} wert={verkehr} name="Verkehrsmittel" onwahl={(w) => setze({ verkehr: w })} />{/if}
          <!-- Nur heute; an anderen Tagen bleibt sein Platz leer, damit die Zeile beim Wechsel des Tags nicht umbricht -->
          <span class="vollbild" class:weg={!istHeute}><Rundknopf symbol="vollbild" titel="Tafel im Vollbild" onclick={() => (vollbild = true)} /></span>
        </div>
        {#if vollbild}<Anzeige ort={halt} {art} verkehr={beides ? verkehr : "alle"} onzu={() => (vollbild = false)} />{/if}
        <!-- Ein anderer Bahnhof fängt neu an: unter seinem Namen steht nie die Tafel des vorigen -->
        {#key halt}<Tafel ort={halt} stunden={werte.slice(erste, erste + 3)} {art} verkehr={beides ? verkehr : "alle"} lies={liest} />{/key}
      </div>
    {/snippet}
    {#if k.leer}
      <div class="leer">
        {#if bekannt}
          <Leer titel="Für {ort} wurden {rollend ? 'in den letzten 24 Stunden' : tagMitten(t)}{istHeute && !rollend ? ' noch' : ''} keine tatsächlichen Zeiten gemeldet.">
            {halt ? "Die Tafel zeigt den Fahrplan." : "Wähl oben einen anderen Tag."}
          </Leer>
          {#if halt}{@render tafel()}{/if}
        {:else}
          <Leer titel="Einen Ort namens „{ort}“ gibt es hier nicht.">
            {#if aehnlich?.length}
              <span class="aehnlich">Meinst du {#each aehnlich as a, i (a)}{i ? (i === aehnlich.length - 1 ? " oder " : ", ") : ""}<Verweis href={pfad("ort", a, { tag: weg.frage.tag })}>{a}</Verweis>{/each}?</span>
            {:else}
              Such den Ort oben und wähl ihn aus der Liste.
            {/if}
            {#snippet aktion()}<Knopf href={zurueck}>Zum Überblick</Knopf>{/snippet}
          </Leer>
        {/if}
      </div>
    {:else}
      <div class="zwei ort" class:allein={!k.bahn}>
        <div class="lauf links">
          <h1><Platz laengster={laengsterKopf(ort)}>{k.vorne}<span class={k.stufe}>{k.zahl}</span>{k.hinten}</Platz></h1>
          <ZehnPunkte von={k.von} />
          {#if k.satz.length}<p class="lesen"><Platz laengster={LAENGSTER_SATZ}>{#each k.satz as [text, fett]}{#if fett}<b>{text}</b>{:else}{text}{/if}{/each}</Platz></p>{/if}
          {#if halt}{@render tafel()}{/if}
          {#if !k.bahn && halt}<div class="unten">{#key halt}<Linien {halt} tag={t} lies={liest} />{/key}</div>{/if}
        </div>

        {#if k.bahn && halt}
          <div class="rechts">
            {#key halt}
              <Bahnhof {halt} tag={t} lies={liest} bind:da={bahnhofDa} />
              <Linien {halt} tag={t} lies={liest} wartet={!bahnhofDa} />
            {/key}
          </div>
        {/if}
      </div>
      <SoGerechnet>
        <p>Pünktlich heißt: höchstens 5 Minuten später als im Fahrplan. Fällt ein Halt aus, zählt er als unpünktlich. {k.grundlage} Stunden, in denen kaum etwas hielt, bleiben ohne Säule.</p>
        <p>Die Tafel zeigt Plan und tatsächliche Zeit so, wie die Verkehrsunternehmen sie gemeldet haben. Fehlt eine Meldung, steht dort „nach Fahrplan“.</p>
      </SoGerechnet>
    {/if}
  {/snippet}
</Laden>

<style>
  .oben { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--a-2) var(--a-4); margin: 0 0 var(--a-3) -4px; }
  .ort { grid-template-columns: minmax(0, 7fr) minmax(0, 5fr); gap: var(--a-8); }
  /* Ohne Bahnhof gibt es rechts nichts; dann nimmt die Tafel die ganze Breite */
  .ort.allein { grid-template-columns: minmax(0, 1fr); }
  h1 { max-width: 17em; }
  .allein .lesen, .allein :global(.stundenwahl) { max-width: calc((100% - var(--a-8)) * 7 / 12); }
  .tafelteil { margin-top: var(--a-6); }
  .tafelteil :global(.wahlzeile) { margin: var(--a-5) 0 var(--a-3); }
  .halt { max-width: 360px; margin-top: var(--a-5); }
  .leer { margin-top: var(--a-6); max-width: 680px; }
  .oben :global(.kommt) { margin-left: 4px; }
  .rechts { display: grid; gap: var(--a-7); }
  .vollbild { margin-left: auto; }
  .vollbild.weg { visibility: hidden; }
  .unten { margin-top: var(--a-7); }
  @media (max-width: 860px) {
    .ort { grid-template-columns: minmax(0, 1fr); gap: var(--a-7); }
  }
</style>
