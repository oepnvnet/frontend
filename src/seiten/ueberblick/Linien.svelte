<script lang="ts">
  import { Balkenliste, Knopf, Verweis, Wahl, prozent, stufe } from "@oepnvnet/style";
  import Laden from "../../lib/Laden.svelte";
  import { hole, holeEinmal } from "../../lib/daten.ts";
  import { pfad } from "../../lib/weg.svelte.ts";
  import { ausschnitt, fenster } from "../../lib/zeit.ts";
  import { glaubhaft, LINIE_MIN_HALTE, LINIE_UNGLAUBHAFT, linieGesagt } from "../abfrage/abfrage.ts";
  import { listenZeilen } from "../erkunden/erkunden.ts";
  import { linienName } from "../linie/linie.ts";
  import type { Eintrag } from "../../lib/antworten.ts";
  import type { Zeile } from "../../lib/typen.ts";

  interface Props {
    t: string;
    heute: boolean;
    mitTag: boolean;
  }

  /**
   * Linien und Verkehrsunternehmen des Tags, die mit der schlechtesten Pünktlichkeit zuerst. Erst auf Wunsch: der
   * Überblick bleibt kurz. Jede Linie führt zu ihrer Seite, jedes Unternehmen nach Erkunden; dort stehen alle als Liste
   * mit CSV. t: der Tag, mitTag: ob die Adresse ihn nennt (sonst gelten die letzten 24 Stunden, wenn der Server sie kennt).
   */
  let { t, heute, mitTag }: Props = $props();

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
      const roh = d.listen?.[0];
      if (a === "linie") {
        // Wie auf der Abfrage-Seite: Linien mit kaputtem Datenstrom oder zu wenigen Halten bleiben außen vor
        const eintraege = roh?.eintraege ?? [];
        const verdaechtig = new Set(eintraege.filter((e) => e.kennzahl != null && e.kennzahl < LINIE_UNGLAUBHAFT && (e.mit_echtzeit ?? 0) >= LINIE_MIN_HALTE)
          .map((e) => linienName(e.wert).betreiber).filter(Boolean));
        const zeilen = eintraege.filter((e): e is Eintrag & { kennzahl: number } => glaubhaft(e, verdaechtig))
          .map((e): Zeile => ({ name: linieGesagt(e.wert), wert: e.kennzahl, text: prozent(e.kennzahl), stufe: stufe(e.kennzahl), href: pfad("linie", e.wert) }));
        return { zeilen, erkunden };
      }
      return { ...listenZeilen(roh, { schluessel: a, werte: "liste" }, "puenktlichkeit", { von: zeit.stunden ? "" : tag, bis: zeit.stunden ? "" : tag }), erkunden };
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
