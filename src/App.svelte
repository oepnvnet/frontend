<script>
  import Fuss from "./lib/Fuss.svelte";
  import Kopf from "./lib/Kopf.svelte";
  import Stoerung from "./lib/Stoerung.svelte";
  import { weg } from "./lib/weg.svelte.js";
  import Ueberblick from "./seiten/Ueberblick.svelte";
  import Ort from "./seiten/Ort.svelte";
  import Verbindung from "./seiten/Verbindung.svelte";
  import Zahlen from "./seiten/Zahlen.svelte";
  import Erkunden from "./seiten/Erkunden.svelte";
  import Abfrage from "./seiten/Abfrage.svelte";
  import Lage from "./seiten/Lage.svelte";
  import Zug from "./seiten/Zug.svelte";
  import Linie from "./seiten/Linie.svelte";
  import Aufzuege from "./seiten/Aufzuege.svelte";

  const SEITEN = { ueberblick: Ueberblick, ort: Ort, verbindung: Verbindung, zahlen: Zahlen, erkunden: Erkunden, abfrage: Abfrage, lage: Lage, zug: Zug, linie: Linie, aufzuege: Aufzuege };
  const Seite = $derived(SEITEN[weg.seite]);

  function melde(fehler) {
    console.error(fehler); // der Fehler bleibt für die Suche nach der Ursache in der Konsole
  }
</script>

<div class="seitenrahmen">
  <Kopf />
  <main>
    {#if Seite}
      {#key weg.seite + "/" + weg.teile.join("/")}
        <svelte:boundary onerror={melde}>
          <Seite />
          {#snippet failed(_, nochmal)}
            <Stoerung art="fehler" {nochmal} />
          {/snippet}
        </svelte:boundary>
      {/key}
    {:else}
      <Stoerung adresse={location.pathname} />
    {/if}
  </main>
</div>
<Fuss />
