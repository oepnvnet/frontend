<script lang="ts">
  import { Rundknopf } from "@oepnvnet/style";
  import Abfahrt from "./Abfahrt.svelte";
  import Laden from "../../lib/Laden.svelte";
  import { holeEinmal } from "../../lib/daten.ts";
  import { pfad } from "../../lib/weg.svelte.ts";
  import { abfahrten } from "./abfahrten.ts";
  import { adresse, leseFrage, serverFrage, TAGESARTEN, type Reisefrage } from "./frage.ts";
  import { lies, vergiss } from "./strecken.ts";
  import { holeReisezeiten } from "./rechnung.ts";
  import { GRUPPEN_STUFE, gruppe, kopf } from "./rangliste.ts";

  /**
   * Bevor jemand fragt: drei Strecken mit ihrer echten Antwort, werktags von 6 bis 9 Uhr. Die Strecken hat der Server
   * schon gerechnet, die Antwort kommt aus seinem Zwischenspeicher. Je Strecke stehen die empfohlenen Abfahrten als
   * Zeilen wie in der Rangliste; ein Tipp öffnet die ganze Antwort.
   * Darüber die Strecken, die sich jemand in diesem Browser gemerkt hat, mit ihrer Antwort und zum Entfernen.
   */
  let meine = $state(lies());
  const wann = (f: Reisefrage) => `${TAGESARTEN.find((t) => t.wert === f.tage)?.name ?? ""}, ${f.vonH} bis ${f.bisH} Uhr`;
  // ohne: die Strecke, deren ganze Antwort die Seite schon zeigt, steht hier nicht noch einmal
  interface Props {
    ohne?: Pick<Reisefrage, "von" | "nach"> | null;
  }

  let { ohne = null }: Props = $props();
  type Strecke = Reisefrage | Pick<Reisefrage, "von" | "nach">;
  const ALLE = [
    { von: "Köln Hbf", nach: "Koblenz Hbf" },
    { von: "Hamburg Hbf", nach: "Berlin Hbf" },
    { von: "Bad Salzdetfurth Ortberg", nach: "Hildesheim Hbf" },
  ];
  const STRECKEN = $derived(ALLE.filter((s) => !(ohne && s.von === ohne.von && s.nach === ohne.nach)));

  const frageFuer = (s: Strecke) => async () => {
    const f = "vonH" in s ? s : leseFrage({ ...s });
    // Je Sitzung einmal: holeEinmal merkt sich die Antwort jeder Seite der Rechnung
    const antwort = await holeReisezeiten(serverFrage(f), { holen: (a, frage) => holeEinmal(a, frage) });
    const zeilen = abfahrten(antwort);
    const satz = kopf(zeilen, antwort, f);
    const beste = satz.beste.map((k) => zeilen.find((z) => z.schluessel === k)).filter((z) => z !== undefined);
    return { satz, beste, tagesart: antwort.tagesart };
  };
</script>

{#snippet antwort(s: Strecke, href: string)}
  <Laden frage={frageFuer(s)} zeilen={2}>
    {#snippet children({ satz, beste, tagesart })}
      {#if beste.length}
        {#each beste as z (z.schluessel)}<Abfahrt {z} {tagesart} {href} empfohlen stufe={GRUPPEN_STUFE[gruppe(z)]} />{/each}
      {:else}
        <p class="satz">{#each satz.teile as [text]}{text}{/each}</p>
      {/if}
    {/snippet}
  </Laden>
{/snippet}

{#if meine.length}
  <section class="beispiele meine">
    <h2>Meine Strecken</h2>
    {#each meine as s (s.von + s.nach + s.tage + s.vonH + s.bisH)}
      {@const href = pfad("verbindung", adresse(s))}
      <div class="strecke">
        <div class="name">
          <a {href}>{s.von} → {s.nach}</a>
          <span class="wann">{wann(s)}</span>
          <Rundknopf symbol="zu" titel="{s.von} → {s.nach} vergessen" onclick={() => { vergiss(s); meine = lies(); }} />
        </div>
        {@render antwort(s, href)}
      </div>
    {/each}
  </section>
{/if}

<section class="beispiele">
  <h2>Weitere Beispiele</h2>
  {#each STRECKEN as s (s.von + s.nach)}
    {@const href = pfad("verbindung", { von: s.von, nach: s.nach })}
    <div class="strecke">
      <div class="name"><a {href}>{s.von} → {s.nach}</a></div>
      {@render antwort(s, href)}
    </div>
  {/each}
</section>

<style>
  .beispiele { container: abfahrten / inline-size; display: grid; gap: var(--a-6); max-width: 880px; }
  h2 { font-size: var(--t-abschnitt); line-height: 1.3; letter-spacing: -.01em; }
  /* Jede Strecke: ihr Name als Verweis auf die ganze Antwort, darunter die empfohlenen Abfahrten als Zeilen */
  .strecke { display: grid; }
  .name { display: flex; flex-wrap: wrap; align-items: center; gap: 0 var(--a-3); min-height: var(--h); padding-bottom: var(--a-1); border-bottom: 1px solid var(--linie); }
  .name a { font-weight: 600; color: inherit; text-decoration: underline; text-decoration-color: var(--linie-2); text-underline-offset: 4px; }
  .name a:hover { text-decoration-color: currentColor; }
  .name :global(.rundknopf) { margin-left: auto; }
  .satz { padding: var(--a-4) 0; color: var(--tinte-2); }
  .wann { font-size: var(--t-klein); color: var(--tinte-2); }
</style>
