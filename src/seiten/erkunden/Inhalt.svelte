<script lang="ts">
  import { Balkenliste, Deutschlandkarte, Hinweis, Knopf, Liste, Tagesverlauf, Verlauf } from "@oepnvnet/style";
  import Auswahl from "../../lib/Auswahl.svelte";
  import Laden from "../../lib/Laden.svelte";
  import SoGerechnet from "../../lib/SoGerechnet.svelte";
  import { wasWort, zeitWort } from "../abfrage/abfrage.ts";
  import { einTag, leseAuswahl, mitWert, serverAuswahl, type Auswahl as Auswahlwerte } from "../../lib/auswahl.ts";
  import { hole, holeEinmal } from "../../lib/daten.ts";
  import { setze, weg } from "../../lib/weg.svelte.ts";
  import { fenster } from "../../lib/zeit.ts";
  import { saeulen, stunden } from "../ort/kopf.ts";
  import { dimLabel, gleisBild, gleisPasst, gleisSatz, grundlageSatz, kartenLegende, kartenOrte, KARTE_ANZAHL, kopfsatz, listenCsv, listenFrage, listenZeilen, nebensatz, tageVerlauf, wertText } from "./erkunden.ts";
  import type { Dimension, Verzeichnis, Werteliste } from "../../lib/antworten.ts";

  interface Props {
    vz: Verzeichnis;
  }

  /**
   * Erkunden mit geladenem Verzeichnis (vz): zuerst die Antwort, darunter die Auswahl in einer Zeile, dann der Verlauf,
   * die Liste, die Gleiswechsel und die Karte. Antwort und Rest teilen sich eine Frage an den Server; Liste und Gleiswechsel
   * laden für sich, denn die Gleiswechsel mehrerer Wochen brauchen lange.
   */
  let { vz }: Props = $props();

  const KACHELN = ["puenktlichkeit", "mittel", "ausfall", "halte", "echtzeitanteil", "p90"];
  const auswahl = $derived(leseAuswahl(weg.frage, { dimensionen: vz.dimensionen.map((d) => d.schluessel), kennzahlen: vz.kennzahlen.map((k) => k.schluessel) }));

  async function lade(a: Auswahlwerte) {
    const mitFenster = !a.von && (await fenster({}, holeEinmal));
    const basis = serverAuswahl(a, mitFenster);
    // Was abgeschlossen ist, ändert sich nicht mehr und gilt für die Sitzung
    const lies = a.von ? holeEinmal : hole;
    const [d, karte] = await Promise.all([
      lies("/erkunden/abfrage", { ...basis, kennzahl: a.kennzahl, verlauf: true, kacheln: KACHELN, listen: [] }),
      a.kennzahl !== "halte" ? lies("/erkunden/karte", { ...basis, kennzahl: a.kennzahl }).catch(() => "fehlt" as const) : null,
    ]);
    const was = wasWort(a), zeit = zeitWort(a, mitFenster);
    const vorn = was ? `${was}: ${zeit.charAt(0).toLowerCase()}${zeit.slice(1)}` : zeit;
    return { a, d, vorn, karteFehlt: karte === "fehlt", orte: karte === "fehlt" ? [] : kartenOrte(karte, KARTE_ANZAHL, a.kennzahl, vz) };
  }

  // Die Liste je Wert einer Dimension, in der Adresse als liste= (Vorgabe Gattung); eine eigene Frage, damit der
  // Wechsel der Dimension nur sie neu lädt
  const listenDim = $derived(vz.dimensionen.find((d) => d.schluessel === (vz.listen.includes(weg.frage.liste as string) ? weg.frage.liste : "gattung")) ?? vz.dimensionen[0]);
  const kennzahlName = (k: string) => vz.kennzahlen.find((x) => x.schluessel === k)?.name ?? k;
  const frageListe = $derived.by(() => {
    const a = auswahl, dim = listenDim, f = weg.frage;
    return async () => {
      const mitFenster = !a.von && (await fenster({}, holeEinmal));
      const lies = a.von ? holeEinmal : hole;
      const d = await lies("/erkunden/abfrage", { ...serverAuswahl(a, mitFenster), kennzahl: a.kennzahl, verlauf: false, kacheln: [], listen: [listenFrage(dim, vz)] });
      const liste = d.listen?.find((l) => l.dimension === dim.schluessel);
      return { dim, liste, ...listenZeilen(liste, dim, a.kennzahl, f) };
    };
  });

  const frageGleis = $derived.by(() => {
    const a = auswahl;
    return async (signal: AbortSignal) => {
      const { von, bis } = serverAuswahl(a, !a.von && (await fenster({}, holeEinmal)));
      const bahnhof = a.bedingungen[0]?.werte[0] ?? "";
      const g = await (a.von ? holeEinmal : hole)("/muster/gleiswechsel", { von, bis, bahnhof }, { signal });
      return { satz: gleisSatz(g, bahnhof), bild: gleisBild(g) };
    };
  });
  let gleisMehr = $state(false);

  function ladeCsv(l: { dim: Dimension; liste: Werteliste | undefined }) {
    const datei = `oepnv-${l.dim.schluessel}-${auswahl.von || "heute"}${auswahl.bis && auswahl.bis !== auswahl.von ? "-" + auswahl.bis : ""}.csv`;
    const k = vz.kennzahlen.find((x) => x.schluessel === auswahl.kennzahl);
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([listenCsv(l.liste, l.dim.name, k?.einheit ? `${k.name} (${k.einheit})` : kennzahlName(auswahl.kennzahl))], { type: "text/csv;charset=utf-8" }));
    a.download = datei;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  // Eine Frage je Auswahl; beide Teile der Seite bekommen dieselbe Antwort
  const frage = $derived.by(() => {
    const a = auswahl;
    let antwort: ReturnType<typeof lade> | undefined;
    return () => (antwort ??= lade(a));
  });
</script>

<div class="antwort" class:lang={!!wasWort(auswahl)}>
  <Laden {frage} zeilen={1}>
    {#snippet children({ a, d, vorn })}
      {@const kopf = kopfsatz(d, a.kennzahl, a.toleranz, vorn)}
      {#if kopf}
        <h1>{kopf.vorne}<span class={kopf.stufe}>{kopf.zahl}</span>{kopf.hinten}</h1>
      {:else}
        <h1>Für diese Auswahl wurden keine tatsächlichen Zeiten gemeldet.</h1>
      {/if}
    {/snippet}
  </Laden>
</div>

<Auswahl verzeichnis={vz} {auswahl} />

<Laden {frage} zeilen={6}>
  {#snippet children({ a, d, orte, karteFehlt, vorn })}
    {@const kopf = kopfsatz(d, a.kennzahl, a.toleranz, vorn)}
    <!-- Eine Karte mit wenigen Punkten sagt nichts: sie kommt ab zehn Bahnhöfen -->
    {@const karte = orte.length >= 10}
    <div class="erkunden" class:ohneKarte={!karte}>
      <div class="lauf">
        {#if kopf}
          <p class="lesen">{#each nebensatz(d, a.kennzahl) as [t, fett]}{#if fett}<b>{t}</b>{:else}{t}{/if}{/each}</p>
        {:else}
          <p class="lesen">Wähl einen längeren Zeitraum oder nimm eine Einschränkung heraus.</p>
        {/if}
        {#each d.hinweise ?? [] as h}<Hinweis art="vorsicht">{h}</Hinweis>{/each}
        {#if karteFehlt}<Hinweis art="vorsicht">Die Karte der Bahnhöfe lädt gerade nicht. Versuch es in ein paar Minuten noch einmal.</Hinweis>{/if}

        {#if kopf && a.kennzahl === "puenktlichkeit" && einTag(a) && d.verlauf_stufe === "stunde"}
          {@const werte = stunden(d.verlauf, a.von || null)}
          <h2>Stunde für Stunde</h2>
          <Tagesverlauf werte={saeulen(werte)} ab={werte[0]?.stunde ?? 0} />
        {/if}

        {#if kopf && tageVerlauf(d, a.kennzahl).length}
          <h2>Tag für Tag</h2>
          <Verlauf werte={tageVerlauf(d, a.kennzahl)} art={a.kennzahl === "puenktlichkeit" ? "anteil" : "wert"}
            format={a.kennzahl === "puenktlichkeit" ? undefined : (w) => wertText(a.kennzahl, w)}
            onwahl={(t) => setze({ von: t.zeit, bis: t.zeit })} />
        {/if}

        {#if kopf}
          <div class="liste">
            <h2>Je {dimLabel(listenDim)}</h2>
            <div class="listenwahl">
              <Liste name="Aufteilen nach" optionen={vz.listen.map((k) => ({ wert: k, name: dimLabel(vz.dimensionen.find((x) => x.schluessel === k) ?? { schluessel: k }) }))}
                wert={listenDim.schluessel} onwahl={(w) => setze({ liste: w })} />
            </div>
            <Laden frage={frageListe} zeilen={6}>
              {#snippet children(l)}
                {#if l.zeilen.length}
                  <Balkenliste zeilen={l.zeilen} ordnung={l.ordnung} bis={l.bis} menge="Werte" anzahl={10} />
                {:else}
                  <p class="lesen">In dieser Auswahl hat nichts genug Halte für eine Aussage.</p>
                {/if}
                <p class="klein">
                  {#if l.ohne}Ohne {l.ohne} mit weniger als {vz.mindestfahrten} gemeldeten Halten.{" "}{/if}
                  <Knopf art="text" onclick={() => ladeCsv(l)}>Als Tabelle laden (CSV)</Knopf>
                </p>
              {/snippet}
            </Laden>
          </div>
        {/if}

        {#if gleisPasst(a.bedingungen)}
          <h2>Gleiswechsel</h2>
          <Laden frage={frageGleis} zeilen={2}>
            {#snippet children({ satz, bild })}
              <p class="lesen">{satz || "Für diese Auswahl wurden keine Gleise gemeldet."}</p>
              {#if gleisMehr}
                {#if bild.stunden.length}<Verlauf werte={bild.stunden} art="wert" format={(w) => wertText("ausfall", w)} />{/if}
                {#if bild.bahnhoefe.length > 1}<Balkenliste zeilen={bild.bahnhoefe} bis={100} menge="Bahnhöfe" anzahl={5} />{/if}
              {:else if bild.stunden.length || bild.bahnhoefe.length > 1}
                <div class="mehr"><Knopf art="text" onclick={() => (gleisMehr = true)}>Je Stunde und Bahnhof</Knopf></div>
              {/if}
            {/snippet}
          </Laden>
        {/if}
      </div>
      {#if karte}
        <div class="karte lauf">
          <h2>Die größten Bahnhöfe auf der Karte</h2>
          <Deutschlandkarte {orte} legende={kartenLegende(a.kennzahl, vz)} onwahl={(o) => setze(mitWert(weg.frage, "bahnhof", "ist", o.name))} />
        </div>
      {/if}
    </div>
    <SoGerechnet><p>{grundlageSatz(d, a.toleranz)}</p><p>Die Karte zeigt die {KARTE_ANZAHL} Bahnhöfe mit dem meisten Verkehr. Bei anderen Werten als der Pünktlichkeit teilt sie die Bahnhöfe in vier gleich große Gruppen: grün das beste Viertel, rot das schlechteste.</p></SoGerechnet>
  {/snippet}
</Laden>

<style>
  /* Die Antwort hat ihre Höhe, bevor sie da ist: zwei Zeilen der Überschrift, auf Telefonen drei */
  .antwort { min-height: calc(1.14 * var(--t-aussage)); }
  /* Mit einer Wahl vorn („Köln Hbf: gestern …“) braucht die Antwort zwei Zeilen */
  .antwort.lang { min-height: calc(2 * 1.14 * var(--t-aussage)); }
  @media (max-width: 640px) { .antwort.lang { min-height: calc(3 * 1.14 * var(--t-aussage)); } }
  .antwort :global(h1) { max-width: 20em; }
  .erkunden { display: grid; grid-template-columns: minmax(0, 7fr) minmax(0, 5fr); gap: var(--a-8); align-items: start; }
  .erkunden.ohneKarte { grid-template-columns: minmax(0, 1fr); }
  .lauf :global(h2), .karte h2 { font-size: var(--t-abschnitt); line-height: 1.3; letter-spacing: -.01em; }
  .liste { display: grid; gap: var(--a-4); }
  .mehr { margin-left: -6px; }
  .listenwahl { max-width: 320px; }
  .klein { display: flex; flex-wrap: wrap; align-items: center; gap: 0 var(--a-3); margin-left: -6px; font-size: var(--t-klein); color: var(--tinte-2); }
  @media (max-width: 1023px) { .antwort { min-height: calc(2 * 1.14 * var(--t-aussage)); } }
  @media (max-width: 860px) {
    .erkunden { grid-template-columns: minmax(0, 1fr); gap: var(--a-7); }
  }
  @media (max-width: 640px) {
    .antwort { min-height: calc(3 * 1.14 * var(--t-aussage)); }
  }
</style>
