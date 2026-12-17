<script>
  import { Balkenliste, Knopf, Verweis, Wahl } from "@oepnvnet/style";
  import Laden from "../../lib/Laden.svelte";
  import { hole, holeEinmal } from "../../lib/daten.js";
  import { pfad } from "../../lib/weg.svelte.js";
  import { ausschnitt, fenster } from "../../lib/zeit.js";
  import { listenZeilen } from "../erkunden/erkunden.js";

  /**
   * Linien und Verkehrsunternehmen des Tags, die mit der schlechtesten Pünktlichkeit zuerst. Erst auf Wunsch: der
   * Überblick bleibt kurz. Jede Linie führt zu ihrer Seite, jedes Unternehmen nach Erkunden; dort stehen alle als Liste
   * mit CSV. t: der Tag, mitTag: ob die Adresse ihn nennt (sonst gelten die letzten 24 Stunden, wenn der Server sie kennt).
   */
  let { t, heute, mitTag } = $props();

  let offen = $state(false);
  let art = $state("linie");
  const ARTEN = [{ wert: "linie", name: "Linien" }, { wert: "betreiber", name: "Unternehmen" }];

  const frage = $derived.by(() => {
    const tag = t, a = art, f = mitTag;
    return async () => {
      const mitFenster = await fenster(f ? { tag } : {}, holeEinmal);
      const zeit = ausschnitt(tag, mitFenster);
      const d = await (heute ? hole : holeEinmal)("/erkunden/abfrage", {
        ...zeit, filter: [], toleranz_min: 5, kennzahl: "puenktlichkeit", verlauf: false, kacheln: [],
        listen: [{ dimension: a, anzahl: 50, reihenfolge: "schlechteste", suche: "" }],
      });
      const erkunden = pfad("erkunden", { von: mitFenster ? "" : tag, bis: mitFenster ? "" : tag, liste: a });
      return { ...listenZeilen(d.listen?.[0], { schluessel: a, werte: "liste" }, "puenktlichkeit", { von: zeit.stunden ? "" : tag, bis: zeit.stunden ? "" : tag }), erkunden };
    };
  });
</script>

{#if offen}
  <div class="linien">
    <h2>Wo es am meisten hakte</h2>
    <Wahl optionen={ARTEN} wert={art} name="Linien oder Unternehmen" onwahl={(w) => (art = w)} />
    <Laden {frage} zeilen={6}>
      {#snippet children(l)}
        <Balkenliste zeilen={l.zeilen} ordnung="gegeben" bis={100} menge={art === "linie" ? "Linien" : "Unternehmen"} anzahl={8} />
        <p class="alle"><Verweis href={l.erkunden}>Alle {art === "linie" ? "Linien" : "Unternehmen"} in Erkunden, auch als CSV</Verweis></p>
      {/snippet}
    </Laden>
  </div>
{:else}
  <div class="mehr"><Knopf art="text" onclick={() => (offen = true)}>Linien und Unternehmen</Knopf></div>
{/if}

<style>
  .linien { display: grid; gap: var(--a-4); }
  .linien h2 { font-size: var(--t-abschnitt); line-height: 1.3; letter-spacing: -.01em; }
  .alle { font-size: var(--t-klein); }
  .mehr { margin-left: -6px; }
</style>
