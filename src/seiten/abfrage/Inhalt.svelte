<script lang="ts">
  import { Balkenliste, Hinweis, Knopf, Kreuztabelle, Tagesverlauf, Verlauf } from "@oepnvnet/style";
  import Auswahl from "../../lib/Auswahl.svelte";
  import Laden from "../../lib/Laden.svelte";
  import SoGerechnet from "../../lib/SoGerechnet.svelte";
  import { wasWort } from "./abfrage.ts";
  import { leseAuswahl, serverAuswahl, type Auswahl as Auswahlwerte } from "../../lib/auswahl.ts";
  import { hole, holeEinmal } from "../../lib/daten.ts";
  import { ladend } from "../../lib/ladend.svelte.ts";
  import { weg, type Frage } from "../../lib/weg.svelte.ts";
  import { fenster } from "../../lib/zeit.ts";
  import { dimLabel } from "../erkunden/erkunden.ts";
  import {
    abfrage, alsCsv, beispiele, beispielFragen, beispielQuelleICE, beispielQuelleRE, besteLinien, besteSatz, bildJe, csvName,
    gezeichnet, kopfAbfrage, linienFrage, pivotFrage,
  } from "./abfrage.ts";
  import type { Abfrageantwort, Verzeichnis } from "../../lib/antworten.ts";

  interface Props {
    vz: Verzeichnis;
  }

  /**
   * Abfrage mit geladenem Verzeichnis (vz). Zuerst die Antwort als Satz und als Bild; ohne Eingabe der Tag in
   * Deutschland Stunde für Stunde und die pünktlichsten und unpünktlichsten Linien. Darunter Fragen zum Ausprobieren,
   * jede mit einem Beispiel aus den Daten. Methode, CSV und SQL liegen hinter „So wurde gerechnet“.
   */
  let { vz }: Props = $props();

  let sqlOffen = $state(false);
  const auswahl = $derived(leseAuswahl(weg.frage, { dimensionen: vz.dimensionen.map((d) => d.schluessel), kennzahlen: vz.kennzahlen.map((k) => k.schluessel) }));
  // Ohne Aufteilung und ohne Bedingung zeigt die Seite dazu die Linien des Tags
  const schlicht = $derived(!auswahl.je.length && !auswahl.bedingungen.length);

  // Eine Frage je Auswahl; Antwort oben und Rest unten bekommen dieselbe Antwort. Sie bringt ihre Auswahl (a, f) mit:
  // solange eine neue lädt, gehört die Überschrift so zu den Zahlen, die noch dastehen
  const frage = $derived.by(() => {
    const a = auswahl, nurTag = schlicht, f = weg.frage;
    let antwort: Promise<{ a: Auswahlwerte; f: Frage; d: Abfrageantwort; mitFenster: boolean; linien: ReturnType<typeof besteLinien> | null; linienFehlen: boolean }> | undefined;
    return () => (antwort ??= (async () => {
      const mitFenster = !a.von && (await fenster({}, holeEinmal));
      const basis = serverAuswahl(a, mitFenster);
      const lies = a.von ? holeEinmal : hole;
      const [d, linien] = await Promise.all([
        lies("/editor/abfrage", abfrage({ ...a, je: bildJe(a) }, basis)),
        nurTag ? lies("/erkunden/abfrage", linienFrage(basis)).catch(() => "fehlt" as const) : null,
      ]);
      return { a, f, d, mitFenster, linien: linien && linien !== "fehlt" ? besteLinien(linien) : null, linienFehlen: linien === "fehlt" };
    })());
  });

  // Beispiele für die Fragen: aus den Daten des Vortags, für die Sitzung gemerkt
  const frageBeispiele = async () => {
    const [ice, re] = await Promise.all([holeEinmal("/erkunden/abfrage", beispielQuelleICE()).catch(() => null), holeEinmal("/erkunden/abfrage", beispielQuelleRE()).catch(() => null)]);
    return beispielFragen(beispiele(ice, re));
  };

  function speichere(text: string, name: string) {
    const l = document.createElement("a");
    l.href = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
    l.download = name;
    l.click();
    setTimeout(() => URL.revokeObjectURL(l.href), 1000);
  }

  // Vorsummierte Zahlen je Wert (/erkunden/pivot): Halte, pünktliche, ausgefallene, für eigene Auswertungen
  let pivotLaedt = $state(false);
  let pivotFehler = $state("");
  async function ladePivot() {
    pivotLaedt = true;
    pivotFehler = "";
    try {
      const a = auswahl;
      const mitFenster = !a.von && (await fenster({}, holeEinmal));
      const f = pivotFrage(a, serverAuswahl(a, mitFenster), vz.pivot_dimensionen ?? []);
      const text = await hole("/erkunden/pivot", f);
      speichere("﻿" + text, `oepnv-net-zahlen-${f.dimensionen.join("-")}-${a.von || "heute"}${a.bis && a.bis !== a.von ? "-" + a.bis : ""}.csv`);
    } catch (e) {
      pivotFehler = (e as Error).message;
    } finally {
      pivotLaedt = false;
    }
  }
</script>

<div class="antwort" class:lang={!!wasWort(auswahl)}>
  <Laden {frage} zeilen={1}>
    {#snippet children({ a, d, mitFenster })}
      {@const kopf = kopfAbfrage(d, a, mitFenster)}
      <h1>{#if kopf}{#each kopf as [t, s]}{#if s}<span class={s}>{t}</span>{:else}{t}{/if}{/each}{:else}Für diese Auswahl wurden keine tatsächlichen Zeiten gemeldet.{/if}</h1>
    {/snippet}
  </Laden>
</div>

<Auswahl verzeichnis={vz} {auswahl} je />

<Laden {frage} zeilen={8}>
  {#snippet children({ f, d, linien, linienFehlen })}
    {@const bild = gezeichnet(d, f)}
    {@const satz = besteSatz(d)}
    <div class="lauf bild">
      {#if bild?.art === "stunden"}
        <h2>Stunde für Stunde</h2>
        {#if bild.anteil}<Tagesverlauf werte={bild.werte} />{:else}<Verlauf werte={bild.werte.map((w, h) => w ?? { zeit: String(h).padStart(2, "0"), wert: null })} art="wert" />{/if}
      {:else if bild?.art === "tage"}
        <h2>Tag für Tag</h2>
        <Verlauf werte={bild.werte} art={bild.anteil ? "anteil" : "wert"} />
      {:else if bild?.art === "liste" && bild.zeilen.length}
        <h2>Je {(d.dimensionen ?? []).map(dimLabel).join(" und ")}</h2>
        <Balkenliste zeilen={bild.zeilen} ordnung={bild.ordnung ?? "gegeben"} bis={bild.bis} menge="Werte" anzahl={12} />
      {:else if bild?.art === "tabelle"}
        <h2>{(d.dimensionen ?? []).map(dimLabel).join(" und ")}</h2>
        <Kreuztabelle zeilen={bild.zeilen} spalten={bild.spalten} werte={bild.werte} ecke={bild.ecke} art={bild.anteil ? "anteil" : "wert"} />
        {#if bild.werte.some((r) => r.some((c) => c?.blass))}<p class="klein">Blasse Felder stützen sich auf wenige Halte.</p>{/if}
      {/if}
      {#if satz}<p class="lesen">{satz}</p>{/if}
      {#each (d.hinweise ?? []).filter((h) => !h.includes("schraffiert")) as h}<Hinweis art="vorsicht">{h}</Hinweis>{/each}

      {#if linienFehlen}<Hinweis art="vorsicht">Die pünktlichsten Linien laden gerade nicht. Versuch es in ein paar Minuten noch einmal.</Hinweis>{/if}
      {#if linien && (linien.beste.length || linien.schlechteste.length)}
        <div class="linien">
          {#if linien.schlechteste.length}
            <div><h2>Am wenigsten pünktlich</h2><Balkenliste zeilen={linien.schlechteste} ordnung="gegeben" bis={100} umbruch /></div>
          {/if}
          {#if linien.beste.length}
            <div><h2>Am pünktlichsten</h2><Balkenliste zeilen={linien.beste} ordnung="gegeben" bis={100} umbruch /></div>
          {/if}
        </div>
      {/if}
    </div>
  {/snippet}
</Laden>

<!-- Erst zu sehen, wenn die Antwort darüber steht: sie schöbe die Fragen sonst weg -->
<section class="fragen" class:wartet={ladend.n > 0}>
  <h2>Andere Fragen</h2>
  <Laden frage={frageBeispiele} zeilen={3}>
    {#snippet children(fragen)}
      <ul>
        {#each fragen as f (f.titel)}
          <!-- Die Antwort steht ganz oben -->
          <li><a href={f.href} onclick={() => scrollTo(0, 0)}><b>{f.titel}</b><span>{f.beispiel}</span></a></li>
        {/each}
      </ul>
    {/snippet}
  </Laden>
</section>

<Laden {frage} zeilen={0}>
  {#snippet children({ d })}
    <SoGerechnet>
      <p><b>{d.kennzahl.name}:</b> {d.kennzahl.erklaerung}{#if d.kennzahl.schluessel === "puenktlichkeit"}{" "}Pünktlich heißt: höchstens {d.toleranz_min} Minuten später als im Fahrplan.{/if}</p>
      {#each d.dimensionen ?? [] as dim (dim.schluessel)}<p><b>{dim.name}:</b> {dim.erklaerung}</p>{/each}
      <p>Gezählt wird jeder Halt einer Fahrt. Fällt ein Halt aus oder wird er ausgelassen, zählt er als unpünktlich. Fahrten, für die keine tatsächliche Zeit gemeldet wurde, zählen nur bei der Zahl der Halte. Werte mit wenigen Halten sind blass oder fehlen, weil sie wenig aussagen.</p>
      <div class="werkzeug">
        <Knopf art="text" onclick={() => speichere(alsCsv(d), csvName(d))}>Antwort als Tabelle laden (CSV)</Knopf>
        <Knopf art="text" laedt={pivotLaedt} onclick={ladePivot}>Alle Zahlen dahinter als Tabelle laden (CSV)</Knopf>
        <Knopf art="text" aria-expanded={sqlOffen} onclick={() => (sqlOffen = !sqlOffen)}>{sqlOffen ? "Datenbankabfrage ausblenden" : "Datenbankabfrage zeigen (SQL)"}</Knopf>
      </div>
      {#if pivotFehler}<p role="alert">{pivotFehler}</p>{/if}
      {#if sqlOffen}<pre class="sql">{d.sql}</pre>{/if}
    </SoGerechnet>
  {/snippet}
</Laden>

<style>
  /* Die Antwort hat ihre Höhe, bevor sie da ist */
  .antwort { min-height: calc(2 * 1.14 * var(--t-aussage)); max-width: 1080px; }
  @media (max-width: 640px) { .antwort.lang { min-height: calc(3 * 1.14 * var(--t-aussage)); } }
  .antwort :global(h1) { max-width: 24em; }
  .bild { max-width: 880px; }
  .bild :global(h2), .fragen h2 { font-size: var(--t-abschnitt); line-height: 1.3; letter-spacing: -.01em; }
  .klein { font-size: 12px; color: var(--tinte-2); margin-top: var(--a-2); }
  .linien { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--a-6); }
  .linien > div { display: grid; gap: var(--a-3); align-content: start; }
  .wartet { visibility: hidden; }
  .fragen { margin-top: var(--a-7); max-width: 880px; }
  .fragen ul { list-style: none; margin: var(--a-3) 0 0; padding: 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0 var(--a-6); }
  .fragen a { display: grid; gap: 2px; padding: var(--a-3) 0; color: inherit; text-decoration: none; border-top: 1px solid var(--linie); }
  .fragen a b { font-weight: 600; }
  .fragen a span { font-size: var(--t-klein); color: var(--tinte-2); }
  .fragen a:hover b { text-decoration: underline; text-decoration-thickness: 1.5px; text-underline-offset: 4px; text-decoration-color: var(--linie-2); }
  .werkzeug { display: flex; flex-wrap: wrap; gap: 0 var(--a-4); margin-left: -6px; }
  .sql { max-height: 320px; overflow: auto; padding: var(--a-4); border-radius: var(--a-2); background: var(--flaeche); color: var(--tinte);
    font-size: var(--t-klein); line-height: 1.5; white-space: pre-wrap; word-break: break-word; }
  @media (max-width: 640px) {
    .antwort { min-height: calc(3 * 1.14 * var(--t-aussage)); }
    .linien, .fragen ul { grid-template-columns: minmax(0, 1fr); }
  }
</style>
