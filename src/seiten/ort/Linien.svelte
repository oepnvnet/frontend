<script lang="ts">
  import { Balkenliste } from "@oepnvnet/style";
  import Laden from "../../lib/Laden.svelte";
  import { linienAmHalt, linienfrage } from "./linien.ts";
  import type { Holen } from "../../lib/daten.ts";
  import type { Serverfehler } from "../../lib/typen.ts";

  interface Props {
    halt: string;
    tag: string;
    lies: Holen;
    wartet?: boolean;
  }

  /** Die Linien an einem Halt an einem Tag, jede mit ihrer Pünktlichkeit und ihrer Seite. halt, tag, lies wie auf der Ortsseite. wartet: darüber lädt noch etwas. */
  let { halt, tag, lies, wartet = false }: Props = $props();

  // 400: den Halt gibt es an dem Tag nicht, dann fehlt der Teil; andere Fehler stehen da
  const ohneEingabefehler = (e: Serverfehler | null) => { if (e?.status === 400) return null; throw e; };

  const frage = $derived.by(() => { const l = lies, h = halt, t = tag; return async () => {
    const [v, z] = await Promise.all([l("/erkunden/verbindungen", linienfrage(h, t)).catch(ohneEingabefehler), l("/erkunden/linien", linienfrage(h, t, "linie")).catch(() => null)]);
    return linienAmHalt(v, z);
  }; });
</script>

<Laden {frage} zeilen={5} {wartet}>
  {#snippet children(l)}
    {#if l.zeilen.length}
      <div class="linien">
        <h2>Linien an diesem Halt</h2>
        {#if l.satz}<p class="lesen">{l.satz}</p>{/if}
        <Balkenliste zeilen={l.zeilen} ordnung="gegeben" bis={100} menge="Linien" anzahl={6} />
      </div>
    {/if}
  {/snippet}
</Laden>

<style>
  .linien { display: grid; gap: var(--a-4); }
  .linien h2 { font-size: var(--t-abschnitt); line-height: 1.3; letter-spacing: -.01em; }
</style>
