<script lang="ts">
  import { linieGenannt } from "../../lib/zuege.ts";
  import { pfad } from "../../lib/weg.svelte.ts";
  import Fahrzeugliste from "./Fahrzeugliste.svelte";
  import Tafelrahmen from "./Tafelrahmen.svelte";
  import { artName, betreiberName, name, unterwegs } from "./worte.ts";
  import type { HTMLAttributes } from "svelte/elements";
  import type { Kartenfahrzeug, Kartenlinie } from "../../lib/antworten.ts";

  interface Props extends HTMLAttributes<HTMLElement> {
    linie: Kartenlinie;
    fahrzeuge: Kartenfahrzeug[] | null | "fehlt";
    onwahl: (fahrzeug: Kartenfahrzeug) => void;
    onschliessen: () => void;
  }

  /** Die gewählte Linie: von wo bis wo, was gerade auf ihr fährt. fahrzeuge: null, solange sie laden. */
  let { linie, fahrzeuge, onwahl, onschliessen, ...rest }: Props = $props();

  const titelText = $derived(linie.klasse === "zug" ? linieGenannt(linie.linie) : name({ linie: linie.linie, klasse: linie.klasse, art: linie.art }));
  const betreiber = $derived(betreiberName(linie.betreiber));
</script>

<Tafelrahmen name="Gewählte Linie" {onschliessen} {...rest}>
  {#snippet titel()}{titelText}{/snippet}
  {#snippet unter()}{#if linie.enden[0]}<p>{linie.enden[0]} – {linie.enden[1]}</p>{/if}{/snippet}

  {#if fahrzeuge === "fehlt"}
    <p>Was gerade auf der Linie fährt, lädt gerade nicht.</p>
  {:else if fahrzeuge}
    <p>{unterwegs(fahrzeuge.length, linie.klasse)}</p>
    {#if fahrzeuge.length}<Fahrzeugliste {fahrzeuge} ohneNamen={new Set(fahrzeuge.map(name)).size === 1} {onwahl} />{/if}
  {:else}
    <p>Die Fahrzeuge laden …</p>
  {/if}

  {#snippet fuss()}
    {#if betreiber}<p>{artName(linie.art)} von {betreiber}</p>{/if}
    <a href={pfad("linie", linie.linie_seite)}>Wie pünktlich ist {titelText} sonst?</a>
  {/snippet}
</Tafelrahmen>
