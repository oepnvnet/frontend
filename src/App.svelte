<script>
  import { Knopf, Leer } from "@oepnvnet/style";
  import Fuss from "./lib/Fuss.svelte";
  import Kopf from "./lib/Kopf.svelte";
  import { weg } from "./lib/weg.svelte.js";
  import Ueberblick from "./seiten/Ueberblick.svelte";
  import Ort from "./seiten/Ort.svelte";
  import Verbindung from "./seiten/Verbindung.svelte";
  import Zahlen from "./seiten/Zahlen.svelte";

  const SEITEN = { ueberblick: Ueberblick, ort: Ort, verbindung: Verbindung, zahlen: Zahlen };
  const Seite = $derived(SEITEN[weg.seite]);
</script>

<div class="rahmen">
  <Kopf />
  <main>
    {#if Seite}
      {#key weg.seite + "/" + weg.teile.join("/")}
        <Seite />
      {/key}
    {:else}
      <Leer titel="Diese Seite gibt es nicht.">
        Die Adresse ist vertippt oder veraltet.
        {#snippet aktion()}<Knopf href="/">Zum Überblick</Knopf>{/snippet}
      </Leer>
    {/if}
  </main>
  <Fuss />
</div>
