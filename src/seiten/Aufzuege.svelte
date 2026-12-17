<script>
  import { Balkenliste } from "@oepnvnet/style";
  import Laden from "../lib/Laden.svelte";
  import { hole } from "../lib/daten.js";
  import { uebersicht } from "./aufzuege/aufzuege.js";

  /**
   * Aufzüge und Rolltreppen der DB in ganz Deutschland: wie viele gerade stillstehen, was davon am längsten, und an
   * welchen Bahnhöfen am meisten ausfällt. Jeder Bahnhof führt zu seiner Seite mit dem Weg zum Gleis und dem Feed.
   */
  const frage = async () => uebersicht(await hole("/muster/anlagen/uebersicht"));

  $effect(() => { document.title = "Aufzüge und Rolltreppen | oepnv.net"; });
</script>

<div class="aufzuege">
  <Laden {frage} zeilen={6}>
    {#snippet children(u)}
      {#if !u}
        <h1>Zu Aufzügen und Rolltreppen liegen gerade keine Meldungen vor.</h1>
      {:else}
        <div class="lauf">
          <h1>{u.kopf}</h1>
          {#if u.satz}<p class="lesen">{u.satz}</p>{/if}
          {#if u.dauer.length}
            <h2>Wie lange sie schon stehen</h2>
            <Balkenliste zeilen={u.dauer} ordnung="gegeben" />
          {/if}
          {#if u.jetzt.length}
            <h2>Wo gerade am meisten steht</h2>
            <Balkenliste zeilen={u.jetzt} menge="Bahnhöfe" anzahl={8} />
          {/if}
          {#if u.bahnhoefe.length}
            <h2>Wo seit Beginn der Aufzeichnung am meisten ausfiel</h2>
            <Balkenliste zeilen={u.bahnhoefe} menge="Bahnhöfe" anzahl={8} />
          {/if}
        </div>
      {/if}
    {/snippet}
  </Laden>
</div>

<style>
  .aufzuege { max-width: 860px; }
  h1 { max-width: 20em; }
  .lauf :global(h2) { font-size: var(--t-abschnitt); line-height: 1.3; letter-spacing: -.01em; }
</style>
