<script lang="ts">
  import { Fahrzeug, Rundknopf, stufeVerspaetung } from "@oepnvnet/style";
  import { minuten, name, verspaetungKurz } from "./worte.ts";
  import type { HTMLAttributes } from "svelte/elements";
  import type { Kartenfahrzeug } from "../../lib/antworten.ts";

  interface Props extends HTMLAttributes<HTMLElement> {
    fahrzeuge: Kartenfahrzeug[];
    onwahl: (fahrzeug: Kartenfahrzeug) => void;
    onschliessen: () => void;
  }

  /**
   * Mehrere Fahrzeuge auf einem Punkt der Karte, etwa Züge im selben Bahnhof: eine Zeile je Fahrzeug, ein Tipp wählt es.
   * Steht an derselben Stelle wie die Tafel des gewählten Fahrzeugs.
   */
  let { fahrzeuge, onwahl, onschliessen, ...rest }: Props = $props();

  const liste = $derived([...fahrzeuge].sort((a, b) => name(a).localeCompare(name(b), "de", { numeric: true })));
</script>

<section class="tafel" aria-label="Fahrzeuge an dieser Stelle" {...rest}>
  <header>
    <h2>{fahrzeuge.length} Fahrzeuge an dieser Stelle</h2>
    <Rundknopf symbol="zu" titel="Schließen" onclick={onschliessen} />
  </header>
  <ul>
    {#each liste as f (f.id)}
      {@const spaet = verspaetungKurz(f)}
      <li>
        <button type="button" onclick={() => onwahl(f)}>
          <span class="marke"><Fahrzeug stufe={stufeVerspaetung(f.echtzeit === false ? null : minuten(f.verspaetung))} klasse={f.klasse} art={f.art} /></span>
          <span class="was"><b>{name(f)}</b> nach {f.ziel}</span>
          <span class="spaet {spaet.stufe}">{spaet.text}</span>
        </button>
      </li>
    {/each}
  </ul>
</section>

<style>
  .tafel { display: flex; flex-direction: column; gap: var(--a-3); padding: var(--a-4) var(--a-4) var(--a-5) var(--a-5); background: var(--grund); color: var(--tinte); overflow-y: auto; overscroll-behavior: contain; }
  header { display: flex; justify-content: space-between; align-items: flex-start; gap: var(--a-2); }
  h2 { padding-top: 10px; font-size: var(--t-abschnitt); line-height: 1.3; letter-spacing: -.01em; }
  ul { margin: 0 calc(-1 * var(--a-2)); padding: 0; list-style: none; }
  /* Die Marke steht in einer Spalte, Name und Ziel daneben, die Verspätung darunter: lange Ziele brechen um */
  button { display: grid; grid-template-columns: 22px minmax(0, 1fr); gap: 0 var(--a-2); width: 100%; min-height: var(--h); padding: var(--a-2); border: 0; border-radius: 10px;
    background: none; color: inherit; text-align: left; cursor: pointer; }
  button:hover { background: var(--flaeche); }
  button:focus-visible { outline: 2px solid var(--fokus); outline-offset: -2px; }
  .marke { display: grid; place-items: center; height: 22px; }
  .was { line-height: 22px; }
  .was b { font-weight: 600; }
  .spaet { grid-column: 2; font-size: var(--t-klein); }
  .ohne { color: var(--tinte-2); }
</style>
