<script lang="ts">
  import { Ladelinie } from "@oepnvnet/style";
  import Fuss from "./lib/Fuss.svelte";
  import Kopf from "./lib/Kopf.svelte";
  import Stoerung from "./lib/Stoerung.svelte";
  import { weg, type Weg } from "./lib/weg.svelte.ts";
  import { ladend } from "./lib/ladend.svelte.ts";
  import Ueberblick from "./seiten/Ueberblick.svelte";
  import Ort from "./seiten/Ort.svelte";
  import Verbindung from "./seiten/Verbindung.svelte";
  import Zahlen from "./seiten/Zahlen.svelte";
  import Zusammenhaenge from "./seiten/Zusammenhaenge.svelte";
  import Erkunden from "./seiten/Erkunden.svelte";
  import Abfrage from "./seiten/Abfrage.svelte";
  import Lage from "./seiten/Lage.svelte";
  import Zug from "./seiten/Zug.svelte";
  import Linie from "./seiten/Linie.svelte";
  import Aufzuege from "./seiten/Aufzuege.svelte";
  import Api from "./seiten/Api.svelte";
  import Karte from "./seiten/KarteLaden.svelte";
  import type { Component } from "svelte";

  const SEITEN: Partial<Record<Weg["seite"], Component>> = { ueberblick: Ueberblick, ort: Ort, verbindung: Verbindung, zahlen: Zahlen, zusammenhaenge: Zusammenhaenge, erkunden: Erkunden, abfrage: Abfrage, lage: Lage, zug: Zug, linie: Linie, aufzuege: Aufzuege, api: Api, karte: Karte };
  const Seite = $derived(SEITEN[weg.seite]);

  // Gleich nach dem Wechsel der Seite hat noch kein Teil zu laden begonnen; auch dann fehlt der Fuß noch
  let frisch = $state(true);
  $effect(() => {
    weg.seite; weg.teile.join("/");
    frisch = true;
    const uhr = setTimeout(() => (frisch = false), 700);
    return () => clearTimeout(uhr);
  });

  function melde(fehler: unknown) {
    console.error(fehler); // der Fehler bleibt für die Suche nach der Ursache in der Konsole
  }
</script>

<div class="seitenrahmen" class:laedt={frisch || ladend.n > 0} class:vollkarte={weg.seite === "karte"}>
  <Kopf />
  {#if ladend.neu > 0}<div class="ladelinie"><Ladelinie name="Neue Zahlen laden" /></div>{/if}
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

<style>
  /* Am oberen Rand des Fensters, auch wer weiter unten liest, sieht sie; sie schiebt nichts */
  .ladelinie { position: fixed; z-index: 50; inset: 0 0 auto; }
</style>
