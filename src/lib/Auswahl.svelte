<script>
  import { Datumswahl, Fenster, Hinweis, Knopf, Liste, Schalter, Suche, Wahl } from "@oepnvnet/style";
  import { gewaehltText, KENNZAHL_NAMEN, verkehrAus, mitWert, ohneWert, parameter, TOLERANZEN, zeitraeume, zeitraumArt, zeitraumName } from "./auswahl.js";
  import { hole } from "./daten.js";
  import { setze, weg } from "./weg.svelte.js";
  import { tag } from "./zeit.js";

  /**
   * Die Auswahl über Erkunden und Abfrage in einer Zeile: eine Suche nach Halt, Ort oder Linie, der Zeitraum und
   * „Filter“. Hinter Filter liegt alles Weitere: was gezählt wird, ab wann pünktlich, Fern- oder Nahverkehr, ein eigener
   * Zeitraum und welche Wahl ausgeschlossen wird. Darunter steht in einer leisen Zeile, was von der Vorgabe abweicht;
   * ein Klick nimmt es heraus. Ihr Platz ist immer da, damit darunter nichts springt.
   * verzeichnis: /erkunden/verzeichnis. auswahl: aus leseAuswahl(). je: die Abfrage teilt auf (Liste in der Zeile).
   */
  let { verzeichnis, auswahl, je = false } = $props();

  const dimName = (k) => verzeichnis.dimensionen.find((d) => d.schluessel === k)?.name ?? k;

  // Zeitraum: die Vorgaben als eine Liste; ein eigener Zeitraum steht als weitere Option darin
  const zeitArt = $derived(zeitraumArt(auswahl));
  const ZEITEN = $derived([
    ...zeitraeume().map(({ wert, name }) => ({ wert, name })),
    ...(zeitArt === "zeitraum" ? [{ wert: "zeitraum", name: zeitraumName(auswahl) }] : []),
  ]);
  function waehleZeit(w) {
    const z = zeitraeume().find((x) => x.wert === w);
    if (z) setze({ von: z.von, bis: z.bis });
  }

  // Eine Suche für alles, was man wählen kann; die Art ergibt sich aus der Gruppe des Treffers
  const ARTEN = [["bahnhof", "Halte"], ["gemeinde", "Orte"], ["linie", "Linien"]];
  let text = $state("");
  let gruppen = $state([]);
  let hinweis = $state(null);
  let uhr, lauf = 0;

  function suche(t) {
    clearTimeout(uhr);
    const meiner = ++lauf;
    hinweis = null;
    if (t.trim().length < 2) { gruppen = []; return; }
    uhr = setTimeout(async () => {
      const zeit = auswahl.von ? { von: auswahl.von, bis: auswahl.bis } : { von: tag(-1), bis: tag(0) };
      const frage = (dimension) => hole("/editor/werte", { dimension, suche: t.trim(), frage: { kennzahl: auswahl.kennzahl, ...zeit, filter: [] } });
      const antworten = await Promise.allSettled(ARTEN.map(([d]) => frage(d)));
      if (meiner !== lauf) return;
      gruppen = ARTEN.map(([dimension, name], i) => ({
        name,
        eintraege: (antworten[i].value?.werte ?? []).slice(0, 5).map((w) => ({ wert: `${dimension}\n${w.wert}`, name: w.wert })),
      })).filter((g) => g.eintraege.length);
      if (!gruppen.length) {
        const fehler = antworten.find((a) => a.status === "rejected");
        hinweis = fehler ? { art: "fehler", text: fehler.reason.message } : { art: "sache", text: `Nichts gefunden zu „${t.trim()}“. Anders schreiben oder weniger Buchstaben eingeben.` };
      }
    }, 250);
  }

  function nimm(e) {
    const [dimension, wert] = e.wert.split("\n");
    setze(mitWert(weg.frage, dimension, "ist", wert));
    text = "";
    gruppen = [];
    hinweis = null;
  }

  // Aufteilen (Abfrage): eine Dimension in der Zeile, weitere hinter Filter
  const aufteilbar = $derived((verzeichnis.pivot_dimensionen?.length ? verzeichnis.pivot_dimensionen : verzeichnis.dimensionen.map((d) => d.schluessel))
    .map((k) => ({ wert: k, name: "je " + dimName(k) })));
  const KEINE = { wert: "", name: "insgesamt" };

  // Was von der Vorgabe abweicht, als Zeile zum Herausnehmen
  const gewaehlt = $derived(gewaehltText(auswahl, { dimName, je }));

  let filterOffen = $state(false);
  const KENNZAHLEN = $derived(verzeichnis.kennzahlen.map((k) => ({ wert: k.schluessel, name: KENNZAHL_NAMEN[k.schluessel] ?? k.name })));
  const TOL = TOLERANZEN.map((t) => ({ wert: String(t), name: `höchstens ${t} ${t === 1 ? "Minute" : "Minuten"} später` }));
  const VERKEHR = [{ wert: "", name: "Alle" }, { wert: "Fernverkehr", name: "Fernverkehr" }, { wert: "Nahverkehr", name: "Nahverkehr" }];
  const verkehr = $derived(verkehrAus(auswahl));
  const wahlen = $derived(auswahl.bedingungen.filter((b) => b.dimension !== "bereich"));

  // Eine Wahl ausschließen oder wieder einschließen: der Wert wechselt zwischen `x` und `nicht_x`
  const umschalten = (b, w, aus) => setze(mitWert(weg.frage, b.dimension, aus ? "ist_nicht" : "ist", w));
</script>

<div class="auswahl">
  <div class="zeile">
    <div class="suche"><Suche bind:wert={text} platzhalter="Ort, Linie oder Halt" name="Ort, Linie oder Halt suchen" {gruppen} onsuche={suche} onwahl={nimm} /></div>
    <div class="zeit"><Liste name="" aria-label="Zeitraum" optionen={ZEITEN} wert={zeitArt} onwahl={waehleZeit} /></div>
    {#if je}
      <div class="je"><Liste name="" aria-label="Aufteilen nach" optionen={[KEINE, ...aufteilbar]} wert={auswahl.je[0] ?? ""}
        onwahl={(w) => setze({ je: [w, ...auswahl.je.slice(1)].filter(Boolean).join(",") })} /></div>
    {/if}
    <Knopf art="zweit" symbol="filter" aria-haspopup="dialog" onclick={() => (filterOffen = true)}>Filter</Knopf>
  </div>
  {#if hinweis}<div class="hinweis"><Hinweis art={hinweis.art}>{hinweis.text}</Hinweis></div>{/if}

  <div class="gewaehlt" aria-label="Gewählt">
    {#each gewaehlt as g (g.schluessel)}
      <Knopf art="text" symbol="zu" aria-label="{g.text} entfernen" onclick={() => setze(g.weg(weg.frage))}>{g.text}</Knopf>
    {/each}
  </div>
</div>

<Fenster bind:offen={filterOffen} titel="Filter">
  <Liste name="Was gezählt wird" optionen={KENNZAHLEN} wert={auswahl.kennzahl} onwahl={(w) => setze({ kennzahl: w })} />
  {#if auswahl.kennzahl === "puenktlichkeit"}
    <Liste name="Pünktlich heißt" optionen={TOL} wert={String(auswahl.toleranz)} onwahl={(w) => setze({ toleranz: w })} />
  {/if}
  <div class="gruppe">
    <span class="name">Verkehr</span>
    <Wahl optionen={VERKEHR} wert={verkehr} name="Verkehr" onwahl={(w) => setze({ bereich: w, nicht_bereich: "" })} />
  </div>
  <Datumswahl name="Eigener Zeitraum" bereich von={auswahl.von} bis={auswahl.bis} max={tag(0)} onwahl={({ von, bis }) => von && bis && setze({ von, bis })} />
  {#if je}
    {#each [1, 2] as i (i)}
      {#if auswahl.je.length >= i}
        <Liste name="Und aufteilen nach" optionen={[KEINE, ...aufteilbar.filter((a) => a.wert === auswahl.je[i] || !auswahl.je.includes(a.wert))]} wert={auswahl.je[i] ?? ""}
          onwahl={(w) => { const n = [...auswahl.je]; if (w) n[i] = w; else n.splice(i, 1); setze({ je: n.filter(Boolean).join(",") }); }} />
      {/if}
    {/each}
  {/if}
  {#if wahlen.length}
    <div class="gruppe">
      <span class="name">Gewählt</span>
      {#each wahlen as b (parameter(b.dimension, b.operator))}
        {#each b.werte as w (w)}
          <Schalter an={b.operator === "ist_nicht"} onwechsel={(aus) => umschalten(b, w, aus)}>{w} ausschließen</Schalter>
        {/each}
      {/each}
    </div>
  {/if}
  {#snippet knoepfe()}<Knopf onclick={() => (filterOffen = false)}>Fertig</Knopf>{/snippet}
</Fenster>

<style>
  .auswahl { margin: var(--a-5) 0 var(--a-6); }
  .zeile { display: flex; flex-wrap: wrap; align-items: center; gap: var(--a-3); }
  .suche { flex: 1 1 320px; min-width: 0; max-width: 480px; }
  .zeit { flex: 0 1 200px; min-width: 0; }
  .je { flex: 0 1 220px; min-width: 0; }
  .hinweis { margin-top: var(--a-2); }
  /* Die Zeile mit der Wahl hat immer ihre Höhe, auch leer: Erscheint etwas darin, springt darunter nichts */
  .gewaehlt { display: flex; flex-wrap: wrap; align-items: center; gap: 0 var(--a-3); min-height: var(--h); margin: var(--a-2) 0 0 -6px; }
  .gewaehlt :global(.knopf) { color: var(--tinte-2); text-decoration: none; }
  .gruppe { display: grid; gap: var(--a-2); }
  .name { font-size: var(--t-klein); line-height: 20px; font-weight: 500; color: var(--tinte-2); }
  @media (max-width: 640px) {
    .suche { flex-basis: 100%; max-width: none; }
    .zeit, .je { flex: 1 1 0; }
  }
</style>
