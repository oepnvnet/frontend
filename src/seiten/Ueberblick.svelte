<script>
  import { Band, Deutschlandkarte, Knopf, Leer, Rangliste, Tagesverlauf, ZehnPunkte } from "@oepnvnet/style";
  import Laden from "../lib/Laden.svelte";
  import Tagwahl from "../lib/Tagwahl.svelte";
  import { hole, holeEinmal } from "../lib/daten.js";
  import { geh, setze, weg } from "../lib/weg.svelte.js";
  import { ausschnitt, fenster, gewaehlterTag, tag, tagGewaehlt, tagImSatz } from "../lib/zeit.js";
  import Linien from "./ueberblick/Linien.svelte";
  import SoGerechnet from "../lib/SoGerechnet.svelte";
  import { ortAdresse, orteAuswerten, SPAET, tagAuswerten, TOLERANZ } from "./ueberblick/auswertung.js";
  import { satzEchtzeit, satzLeer, satzMittel, satzOrte, satzTag, satzVerlauf, tagLang } from "./ueberblick/saetze.js";

  /**
   * Überblick über einen Tag in Deutschland: wie viele Halte pünktlich waren, woraus sich der Tag zusammensetzt,
   * wie er verlief und wie es in den großen Orten aussah. Der Tag steht in der Adresse.
   */

  const gewaehlt = $derived(gewaehlterTag(weg.frage));
  // Zählt hoch, wenn die Orte nach einem Fehler neu geladen werden sollen
  let nochmal = $state(0);

  // Laden ruft die Frage erst einen Takt später auf und bemerkt dabei nicht, welchen Tag sie liest.
  // Deshalb gibt es je Tag (und je neuem Versuch) eine eigene Frage; mit ihr lädt Laden neu.
  const frage = $derived(frageFuer(gewaehlt, !tagGewaehlt(weg.frage), nochmal));

  // „Heute“ sind die letzten 24 Stunden, sobald der Server sie kennt; bis dahin der laufende Kalendertag
  function frageFuer(t, heuteGewaehlt) {
    // Ein abgeschlossener Tag ändert sich nicht mehr und wird für die Sitzung gemerkt, der laufende nicht
    const heute = t === tag(0);
    const holen = heute ? hole : holeEinmal;
    return async () => {
      const mitFenster = await fenster(heuteGewaehlt ? {} : { tag: t }, holeEinmal);
      const zeit = { ...ausschnitt(t, mitFenster), filter: [] };
      const dimensionen = mitFenster ? ["tag", "stunde"] : ["stunde"];
      const pivot = (toleranz) => holen("/erkunden/pivot", { ...zeit, toleranz_min: toleranz, dimensionen });
      const [p5, p15, orte] = await Promise.all([
        pivot(TOLERANZ),
        pivot(SPAET).catch(() => null), // ohne ihn zeigt das Band die Verspätungen in einem Teil
        holen("/erkunden/orte", { ...zeit, toleranz_min: TOLERANZ }).then(orteAuswerten, (e) => ({ fehler: e.message })),
      ]);
      const d = { tag: t, heute: heute && !mitFenster, fenster: mitFenster, ...tagAuswerten(p5, p15, { fortlaufend: mitFenster }), orte };
      if (d.leer && !heute) {
        const verzeichnis = await holeEinmal("/erkunden/verzeichnis").catch(() => null);
        d.beginn = verzeichnis?.datenstand?.von ?? null;
      }
      return d;
    };
  }

  const zumOrt = (ort) => geh(ortAdresse(ort, weg.frage.tag));

  $effect(() => {
    document.title = tagGewaehlt(weg.frage)
      ? `Pünktlichkeit in Deutschland am ${tagLang(gewaehlt, { mitJahr: true })} | oepnv.net`
      : "oepnv.net: Wie pünktlich fahren Bus und Bahn?";
  });
</script>

<div class="ueberblick">
  <div class="wahl"><Tagwahl /></div>

  <Laden {frage} zeilen={6}>
    {#snippet children(d)}
      {#if d.leer}
        {@const leer = satzLeer(d.tag, { beginn: d.beginn })}
        <div class="links">
          {#if d.heute || d.fenster}
            <Leer titel={leer.titel}>
              {#snippet aktion()}<Knopf onclick={() => setze({ tag: tag(-1) })}>Gestern ansehen</Knopf>{/snippet}
            </Leer>
          {:else if leer.text}
            <Leer titel={leer.titel}>{leer.text}</Leer>
          {:else}
            <Leer titel={leer.titel} />
          {/if}
        </div>
      {:else}
        {@const satz = satzTag(d.anteil, d.fenster ? "In den letzten 24 Stunden" : tagImSatz(d.tag), { heute: d.heute })}
        {@const echtzeit = satzEchtzeit(d.mit, d.halte)}
        {@const mittel = satzMittel(d.mittel)}
        {@const verlauf = satzVerlauf(d.verlauf, d.anteil, { heute: d.heute, fenster: d.fenster })}
        {@const orte = d.orte.fehler ? [] : d.orte}
        <div class="links lauf">
          <h1>{satz.vor} <span class={satz.stufe}>{satz.zahl}</span> {satz.nach}</h1>
          <ZehnPunkte von={satz.von} />
          {#if mittel}<p class="lesen">{mittel.vor} <b>{mittel.fett}</b> {mittel.nach}</p>{/if}
          <Band teile={d.teile} />

          {#if d.verlauf.length}
            {#if verlauf}<h2>{verlauf}</h2>{/if}
            <Tagesverlauf werte={d.verlauf} ab={d.fenster ? d.verlauf[0].stunde : 0} />
          {/if}

          {#if d.orte.fehler}
            <Leer titel={d.orte.fehler} fehler>
              {#snippet aktion()}<Knopf art="zweit" onclick={() => nochmal++}>Noch einmal versuchen</Knopf>{/snippet}
            </Leer>
          {:else if orte.length}
            {@const satzO = satzOrte(orte, { heute: d.heute })}
            {#if satzO}<h2>{satzO}</h2>{/if}
            <Rangliste {orte} onwahl={zumOrt} />
          {/if}

          <Linien t={d.tag} heute={d.heute || d.fenster} mitTag={tagGewaehlt(weg.frage)} />
          <SoGerechnet>
            <p>Pünktlich heißt: höchstens {TOLERANZ} Minuten später als im Fahrplan. Fällt ein Halt aus, zählt er als unpünktlich.</p>
            <p>{#if echtzeit.alle}Gezählt sind die {echtzeit.mit} von {echtzeit.alle} Halten, für die Bus- und Bahnunternehmen die tatsächliche Zeit gemeldet haben.{:else}Für alle {echtzeit.mit} Halte haben die Bus- und Bahnunternehmen die tatsächliche Zeit gemeldet.{/if}</p>
            <p>Auf der Karte stehen die Städte und Gemeinden mit dem meisten Verkehr, jede in der Farbe ihrer Pünktlichkeit.</p>
          </SoGerechnet>
        </div>
        {#if orte.length}
          <div class="karte"><Deutschlandkarte {orte} onwahl={zumOrt} /></div>
        {/if}
      {/if}
    {/snippet}
  </Laden>
</div>

<style>
  /* Links die Aussagen, rechts die Karte. Laden legt Gerüst und Fehler direkt in das Raster, dorthin, wo der Inhalt steht. */
  .ueberblick { display: grid; grid-template-columns: minmax(0, 7fr) minmax(0, 5fr); column-gap: var(--a-8); align-items: start; }
  .ueberblick > :global(*) { grid-column: 1; }
  .ueberblick > .karte { grid-column: 2; grid-row: 1 / span 2; }
  .wahl { margin-bottom: var(--a-5); }

  .links > h1 + :global(.zehn) { margin-top: var(--a-4); }
  .links h2 { font-size: var(--t-abschnitt); line-height: 1.3; letter-spacing: -.01em; }

  @media (max-width: 860px) {
    .ueberblick { grid-template-columns: minmax(0, 1fr); }
    .ueberblick > .karte { grid-column: 1; grid-row: auto; margin-top: var(--a-7); }
  }
</style>
