<script lang="ts">
  import { Fahrzeug, stufeVerspaetung } from "@oepnvnet/style";
  import { minuten, name, verspaetungKurz } from "./worte.ts";
  import type { Kartenfahrzeug } from "../../lib/antworten.ts";

  interface Props {
    fahrzeuge: Kartenfahrzeug[];
    ohneNamen?: boolean;
    onwahl: (fahrzeug: Kartenfahrzeug) => void;
  }

  /** Eine Zeile je Fahrzeug, ein Tipp wählt es. ohneNamen: nur das Ziel, wenn alle dieselbe Linie sind. */
  let { fahrzeuge, ohneNamen = false, onwahl }: Props = $props();

  const ziel = (f: Kartenfahrzeug) => f.ziel_name ?? f.ziel;
  const liste = $derived([...fahrzeuge].sort((a, b) => (ohneNamen ? ziel(a).localeCompare(ziel(b), "de") : 0) || name(a).localeCompare(name(b), "de", { numeric: true })));
</script>

<ul>
  {#each liste as f (f.id)}
    {@const spaet = verspaetungKurz(f)}
    <li>
      <button type="button" onclick={() => onwahl(f)}>
        <span class="marke"><Fahrzeug stufe={stufeVerspaetung(f.echtzeit === false ? null : minuten(f.verspaetung))} klasse={f.klasse} art={f.art} /></span>
        <span class="was">{#if !ohneNamen}<b>{name(f)}</b>{" "}{/if}nach {ziel(f)}</span>
        <span class="spaet {spaet.stufe}">{spaet.text}</span>
      </button>
    </li>
  {/each}
</ul>

<style>
  ul { margin: 0 calc(-1 * var(--a-2)); padding: 0; list-style: none; }
  /* Die Marke steht in einer Spalte, Name und Ziel daneben, die Verspätung darunter: lange Ziele brechen um */
  button { display: grid; grid-template-columns: 22px minmax(0, 1fr); gap: 0 var(--a-2); width: 100%; min-height: var(--h); padding: var(--a-2); border: 0; border-radius: 10px;
    background: none; color: inherit; text-align: left; cursor: pointer; }
  button:hover { background: var(--flaeche); }
  button:focus-visible { outline: 2px solid var(--fokus); outline-offset: -2px; }
  .marke { display: grid; place-items: center; height: 22px; }
  .was { line-height: 22px; overflow-wrap: anywhere; }
  .was b { font-weight: 600; }
  .spaet { grid-column: 2; font-size: var(--t-klein); }
  .gut { color: var(--gut); } .zaeh { color: var(--zaeh); } .schlecht { color: var(--schlecht); } .ohne { color: var(--tinte-2); }
</style>
