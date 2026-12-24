<script lang="ts">
  import { Datumswahl, Fenster, Knopf, Liste, Schalter, Suche, Wahl } from "@oepnvnet/style";
  import { gewaehltText, KENNZAHL_NAMEN, verkehrAus, mitWert, parameter, TOLERANZEN, zeitraeume, zeitraumArt, zeitraumName, type Auswahl } from "./auswahl.ts";
  import { baueSuche, type Suchart } from "./suchlauf.ts";
  import { setze, weg } from "./weg.svelte.ts";
  import { BEGINN, tag } from "./zeit.ts";
  import { zugGesagt } from "./zuege.ts";
  import type { Suchgruppe } from "@oepnvnet/style";
  import type { Bedingung, Verzeichnis } from "./antworten.ts";

  interface Props {
    verzeichnis: Verzeichnis;
    auswahl: Auswahl;
    je?: boolean;
  }

  /**
   * Die Auswahl über Erkunden und Abfrage in einer Zeile: eine Suche nach Halt, Ort oder Linie, der Zeitraum und
   * „Filter“. Hinter Filter liegt alles Weitere: was gezählt wird, ab wann pünktlich, Fern- oder Nahverkehr, ein eigener
   * Zeitraum und welche Wahl ausgeschlossen wird. Darunter steht in einer leisen Zeile, was von der Vorgabe abweicht;
   * ein Klick nimmt es heraus. Ihr Platz ist immer da, damit darunter nichts springt.
   * verzeichnis: /erkunden/verzeichnis. auswahl: aus leseAuswahl(). je: die Abfrage teilt auf (Liste in der Zeile).
   */
  let { verzeichnis, auswahl, je = false }: Props = $props();

  const dimName = (k: string) => (k === "gattung" ? "Zugart" : verzeichnis.dimensionen.find((d) => d.schluessel === k)?.name ?? k);

  // Zeitraum: die Vorgaben als eine Liste; ein eigener Zeitraum steht als weitere Option darin
  const zeitArt = $derived(zeitraumArt(auswahl));
  const ZEITEN = $derived([
    ...zeitraeume().map(({ wert, name }) => ({ wert, name })),
    ...(zeitArt === "zeitraum" ? [{ wert: "zeitraum", name: zeitraumName(auswahl) }] : []),
  ]);
  function waehleZeit(w: string) {
    const z = zeitraeume().find((x) => x.wert === w);
    if (z) setze({ von: z.von, bis: z.bis });
  }

  // Eine Suche für alles, was man wählen kann; die Art ergibt sich aus der Gruppe des Treffers
  interface Treffer { wert: string; name: string }
  const art = (dimension: string, name: string): Suchart<Treffer> => ({ dimension, name, je: 5, umlaute: dimension !== "linie", eintrag: (w) => ({ wert: `${dimension}\n${w.wert}`, name: w.wert }) });
  let text = $state("");
  let gruppen = $state<Suchgruppe<Treffer>[]>([]);
  let hinweis = $state("");
  const suche = baueSuche<Treffer>({
    arten: [art("bahnhof", "Halte"), art("gemeinde", "Orte"), art("linie", "Linien")],
    frage: () => ({ kennzahl: auswahl.kennzahl, ...(auswahl.von ? { von: auswahl.von, bis: auswahl.bis } : { von: tag(-1), bis: tag(0) }), filter: [] }),
    melde: (g, h) => { gruppen = g; hinweis = h; },
  });

  function nimm(e: Treffer) {
    const [dimension, wert] = e.wert.split("\n");
    setze(mitWert(weg.frage, dimension, "ist", wert));
    text = "";
    gruppen = [];
    hinweis = "";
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
  const umschalten = (b: Bedingung, w: string, aus: boolean) => setze(mitWert(weg.frage, b.dimension, aus ? "ist_nicht" : "ist", w));
</script>

<div class="auswahl">
  <div class="zeile">
    <div class="suche"><Suche bind:wert={text} platzhalter="Ort, Linie oder Halt" name="Ort, Linie oder Halt suchen" {gruppen} {hinweis} onsuche={suche} onwahl={nimm} /></div>
    <div class="zeit" class:eigen={zeitArt === "zeitraum"}><Liste name="" aria-label="Zeitraum" optionen={ZEITEN} wert={zeitArt} onwahl={waehleZeit} /></div>
    {#if je}
      <div class="je"><Liste name="" aria-label="Aufteilen nach" optionen={[KEINE, ...aufteilbar]} wert={auswahl.je[0] ?? ""}
        onwahl={(w) => setze({ je: [w, ...auswahl.je.slice(1)].filter(Boolean).join(",") })} /></div>
    {/if}
    <Knopf art="zweit" symbol="filter" aria-haspopup="dialog" onclick={() => (filterOffen = true)}>Filter</Knopf>
    <!-- Was von der Vorgabe abweicht, steht in derselben Zeile: ohne Wahl bleibt kein leerer Streifen -->
    {#each gewaehlt as g (g.schluessel)}
      <span class="gewaehlt"><Knopf art="text" symbol="zu" aria-label="{g.text} entfernen" onclick={() => setze(g.weg(weg.frage))}>{g.text}</Knopf></span>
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
  <Datumswahl name="Eigener Zeitraum" bereich von={auswahl.von} bis={auswahl.bis} min={verzeichnis.datenstand?.von || BEGINN} max={tag(0)} onwahl={({ von, bis }) => { if (von && bis) setze({ von, bis }); }} />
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
          <Schalter an={b.operator === "ist_nicht"} onwechsel={(aus) => umschalten(b, w, aus)}>{b.dimension === "zugnummer" ? zugGesagt(w) : w} ausschließen</Schalter>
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
  .gewaehlt :global(.knopf) { color: var(--tinte-2); text-decoration: none; padding: 0 var(--a-2); }
  .gruppe { display: grid; gap: var(--a-2); }
  .name { font-size: var(--t-klein); line-height: 20px; font-weight: 500; color: var(--tinte-2); }
  @media (max-width: 640px) {
    .suche { flex-basis: 100%; max-width: none; }
    /* Zeitraum und Aufteilung behalten genug Breite für ihren Text; Filter rückt sonst in die nächste Zeile */
    .zeit, .je { flex: 1 1 140px; }
    /* „18.12. bis 21.12.“ braucht die ganze Zeile */
    .zeit.eigen { flex-basis: 100%; }
  }
</style>
