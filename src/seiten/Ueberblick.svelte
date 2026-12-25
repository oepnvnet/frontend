<script lang="ts">
  import { Band, Deutschlandkarte, Knopf, Leer, Rangliste, Tagesverlauf, ZehnPunkte } from "@oepnvnet/style";
  import Laden from "../lib/Laden.svelte";
  import Platz from "../lib/Platz.svelte";
  import Tagwahl from "../lib/Tagwahl.svelte";
  import { hole, holeEinmal } from "../lib/daten.ts";
  import { geh, setze, weg } from "../lib/weg.svelte.ts";
  import { ausschnitt, fenster, gewaehlterTag, tag, tagGewaehlt, tagImSatz } from "../lib/zeit.ts";
  import Linien from "./ueberblick/Linien.svelte";
  import SoGerechnet from "../lib/SoGerechnet.svelte";
  import { ortAdresse, orteAuswerten, SPAET, tagAuswerten, TOLERANZ, type Tagesauswertung, type Vergleichsort } from "./ueberblick/auswertung.ts";
  import { LAENGSTER_SATZ, satzLeer, satzMittel, satzOrte, satzTag, satzVerlauf, tagLang } from "./ueberblick/saetze.ts";

  /**
   * Überblick über einen Tag in Deutschland: wie viele Halte pünktlich waren, woraus sich der Tag zusammensetzt,
   * wie er verlief und wie es in den großen Orten aussah. Der Tag steht in der Adresse.
   */

  /** Was die Seite zum Tag dazu weiß. orte: die Orte oder warum sie fehlen; beginn: erster Tag der Aufzeichnung, nur ohne Daten. */
  interface Umstaende { tag: string; heute: boolean; fenster: boolean; orte: Vergleichsort[] | { fehler: string }; beginn?: string | null }

  const gewaehlt = $derived(gewaehlterTag(weg.frage));
  // Zählt hoch, wenn die Orte nach einem Fehler neu geladen werden sollen
  let nochmal = $state(0);

  // Laden ruft die Frage erst einen Takt später auf und bemerkt dabei nicht, welchen Tag sie liest.
  // Deshalb gibt es je Tag (und je neuem Versuch) eine eigene Frage; mit ihr lädt Laden neu.
  const frage = $derived(frageFuer(gewaehlt, !tagGewaehlt(weg.frage), nochmal));

  // „Heute“ sind die letzten 24 Stunden, sobald der Server sie kennt; bis dahin der laufende Kalendertag
  function frageFuer(t: string, heuteGewaehlt: boolean, _versuch: number) {
    // Ein abgeschlossener Tag ändert sich nicht mehr und wird für die Sitzung gemerkt, der laufende nicht
    const heute = t === tag(0);
    const holen = heute ? hole : holeEinmal;
    return async () => {
      const mitFenster = await fenster(heuteGewaehlt ? {} : { tag: t }, holeEinmal);
      const zeit = { ...ausschnitt(t, mitFenster), filter: [] };
      const dimensionen = mitFenster ? ["tag", "stunde"] : ["stunde"];
      const pivot = (toleranz: number) => holen("/erkunden/pivot", { ...zeit, toleranz_min: toleranz, dimensionen });
      const [p5, p15, orte] = await Promise.all([
        pivot(TOLERANZ),
        pivot(SPAET).catch(() => null), // ohne ihn zeigt das Band die Verspätungen in einem Teil
        holen("/erkunden/orte", { ...zeit, toleranz_min: TOLERANZ }).then((o) => orteAuswerten(o), (e: Error) => ({ fehler: e.message })),
      ]);
      const d: Tagesauswertung & Umstaende = { tag: t, heute: heute && !mitFenster, fenster: mitFenster, ...tagAuswerten(p5, p15, { fortlaufend: mitFenster }), orte };
      if (d.leer && !heute) {
        const verzeichnis = await holeEinmal("/erkunden/verzeichnis").catch(() => null);
        d.beginn = verzeichnis?.datenstand?.von ?? null;
      }
      return d;
    };
  }

  const zumOrt = (ort: Pick<Vergleichsort, "name" | "roh">) => geh(ortAdresse(ort, weg.frage.tag));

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
        {@const mittel = satzMittel(d.mittel)}
        {@const verlauf = satzVerlauf(d.verlauf, d.anteil, { heute: d.heute, fenster: d.fenster })}
        {@const orte = Array.isArray(d.orte) ? d.orte : []}
        {@const ortefehler = Array.isArray(d.orte) ? "" : d.orte.fehler}
        <!-- Links Satz, Teile, Tagesverlauf und Rangliste untereinander, rechts oben die Karte; auf dem Telefon steht die
             Karte gleich unter dem Satz -->
        <div class="raster">
          <div class="kopf lauf">
            <h1><Platz laengster={LAENGSTER_SATZ}>{satz.vor} <span class={satz.stufe}>{satz.zahl}</span> {satz.nach}</Platz></h1>
            <ZehnPunkte von={satz.von} />
          </div>
          {#if !ortefehler && orte.length}
            <div class="karte"><Deutschlandkarte {orte} onwahl={zumOrt} /></div>
          {/if}
          <div class="teile lauf">
            {#if mittel}<p class="lesen">{mittel.vor} <b>{mittel.fett}</b> {mittel.nach}</p>{/if}
            <Band teile={d.teile} />
          </div>
          {#if d.verlauf.length}
            <section class="verlauf-teil lauf">
              {#if verlauf}<h2>{verlauf}</h2>{/if}
              <Tagesverlauf werte={d.verlauf} ab={d.fenster ? d.verlauf[0].stunde : 0} />
            </section>
          {/if}
          {#if ortefehler}
            <section class="orte-teil">
              <Leer titel={ortefehler} fehler>
                {#snippet aktion()}<Knopf art="zweit" onclick={() => nochmal++}>Noch einmal versuchen</Knopf>{/snippet}
              </Leer>
            </section>
          {:else if orte.length}
            {@const satzO = satzOrte(orte, { heute: d.heute })}
            <section class="orte-teil">
              {#if satzO}<h2>{satzO}</h2>{/if}
              <Rangliste {orte} onwahl={zumOrt} />
            </section>
          {/if}
        </div>

        <div class="unten lauf">
          <Linien t={d.tag} heute={d.heute || d.fenster} mitTag={tagGewaehlt(weg.frage)} />
          <SoGerechnet>
            <p>Pünktlich heißt: höchstens {TOLERANZ} Minuten später als im Fahrplan. Fällt ein Halt aus, zählt er als unpünktlich.</p>
            <p>Gezählt sind die Halte, für die Bus- und Bahnunternehmen die tatsächliche Zeit gemeldet haben.</p>
            <p>Die Farben bedeuten überall dasselbe: grün ab 90 % pünktlich, gelb von 82 bis 89 %, rot darunter. Orte mit offensichtlich fehlerhaften Meldungen bleiben außen vor.</p>
          </SoGerechnet>
        </div>
      {/if}
    {/snippet}
  </Laden>
</div>

<style>
  /* Zwei Spalten (7 zu 5): links Satz, Teile, Tagesverlauf und Rangliste, rechts oben die Karte. Die Karte reicht über
     alle Zeilen; was sie höher ist als die linke Spalte, nimmt die letzte Zeile auf, damit links keine Lücken entstehen. */
  .ueberblick { display: grid; gap: var(--a-7); }
  .wahl { margin-bottom: calc(-1 * var(--a-2)); }
  .raster { display: grid; grid-template-columns: minmax(0, 7fr) minmax(0, 5fr); grid-template-rows: auto auto auto 1fr;
    column-gap: var(--a-8); align-items: start; }
  .raster > * { grid-column: 1; }
  .raster > .karte { grid-column: 2; grid-row: 1 / span 4; }
  .teile { display: grid; gap: var(--a-4); margin-top: var(--a-4); }
  .verlauf-teil { display: grid; gap: var(--a-3); margin-top: var(--a-7); }
  .orte-teil { display: grid; gap: var(--a-5); margin-top: var(--a-7); }

  .kopf > h1 + :global(.zehn) { margin-top: var(--a-4); }
  .ueberblick h2 { font-size: var(--t-abschnitt); line-height: 1.3; letter-spacing: -.01em; }
  .orte-teil > h2 { max-width: 34em; }
  .unten { max-width: 860px; }

  @media (max-width: 860px) {
    .raster { grid-template-columns: minmax(0, 1fr); grid-template-rows: none; }
    .raster > .karte { grid-column: 1; grid-row: auto; margin-top: var(--a-6); }
    .verlauf-teil, .orte-teil { margin-top: var(--a-6); }
  }
</style>
