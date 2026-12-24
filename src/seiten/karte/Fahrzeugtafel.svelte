<script lang="ts">
  import { Fahrzeug, Rundknopf, stufeVerspaetung } from "@oepnvnet/style";
  import { artName, betreiberName, halteliste, minuten, name, verspaetungText, verweis } from "./worte.ts";
  import type { HTMLAttributes } from "svelte/elements";
  import type { Fahrzeugdetail, Fahrzeugkopf } from "../../lib/antworten.ts";

  interface Props extends HTMLAttributes<HTMLElement> {
    fahrzeug: Fahrzeugkopf;
    detail?: Fahrzeugdetail | null;
    fehler?: string;
    jetzt: number;
    onschliessen: () => void;
  }

  /**
   * Das gewählte Fahrzeug neben der Karte: Linie und Ziel, wie spät, die nächsten Halte mit Plan und erwarteter
   * Zeit, ein Verweis auf die Seite des Zugs oder der Linie.
   * fahrzeug: aus der Kachel (sofort da). detail: Antwort von /karte/fahrzeug (kommt nach), fehler: Satz, wenn sie
   * nicht kam. jetzt: Unix-Sekunden. onschliessen: schließt die Tafel.
   */
  let { fahrzeug, detail = null, fehler = "", jetzt, onschliessen, ...rest }: Props = $props();

  const f = $derived(detail ?? fahrzeug);
  const spaet = $derived(verspaetungText(f));
  const halte = $derived(halteliste(detail, jetzt));
  const naechste = $derived(halte.filter((h) => !h.vorbei));
  let alle = $state(false);
  const gezeigt = $derived(alle ? halte : naechste.slice(0, 8));
  // Kommen nach dem letzten gezeigten Halt noch weitere, läuft die Linie unter ihm aus
  const weiterNach = $derived(!alle && naechste.length > gezeigt.length);
  const weiter = $derived(verweis(f));
  const betreiber = $derived(betreiberName(f?.betreiber));
  const stufe = $derived(stufeVerspaetung(f?.echtzeit === false ? null : minuten(f?.verspaetung)));
</script>

<section class="tafel" aria-label="Gewähltes Fahrzeug" {...rest}>
  <header>
    <span class="marke"><Fahrzeug {stufe} klasse={f?.klasse} art={f?.art} /></span>
    <div class="titel">
      <h2><span class="linie">{name(f)}</span> nach {f?.ziel ?? "…"}</h2>
      <p class={spaet.stufe}>{spaet.text}</p>
    </div>
    <Rundknopf symbol="zu" titel="Schließen" onclick={onschliessen} />
  </header>

  {#if fehler}
    <p class="leise">{fehler}</p>
  {:else if detail}
    <ol class="halte" class:weiter={weiterNach}>
      {#each gezeigt as h (h.id + h.plan)}
        <li class:vorbei={h.vorbei} class:aus={h.aus}>
          <span class="zeiten"><span class="zeit">{h.plan}</span>{#if h.aus || h.erwartet}<span class="neu {h.stufe}">{h.aus ? "fällt aus" : h.erwartet}</span>{/if}</span>
          <span class="name">{h.name}</span>
        </li>
      {/each}
    </ol>
    {#if halte.length > gezeigt.length || alle}
      <button class="mehr" onclick={() => (alle = !alle)}>{alle ? "Nur die nächsten Halte" : `Alle ${halte.length} Halte`}</button>
    {/if}
  {:else}
    <p class="leise">Die Halte laden …</p>
  {/if}

  <footer>
    {#if betreiber}<p class="leise">{artName(f.art)} von {betreiber}</p>{/if}
    {#if weiter}<a href={weiter.href}>{weiter.text}</a>{/if}
  </footer>
</section>

<style>
  .tafel { display: flex; flex-direction: column; gap: var(--a-4); padding: var(--a-4) var(--a-4) var(--a-5) var(--a-5); background: var(--grund); color: var(--tinte); overflow-y: auto; overscroll-behavior: contain; }
  header { display: grid; grid-template-columns: 22px minmax(0, 1fr) auto; align-items: start; gap: var(--a-2); }
  /* Das Fahrzeug mittig auf der ersten Zeile des Titels und über der Linie der Halte */
  .marke { display: grid; place-items: center; height: calc(var(--t-abschnitt) * 1.3); margin-top: 6px; }
  .titel { padding-top: 6px; min-width: 0; }
  h2 { font-size: var(--t-abschnitt); line-height: 1.3; font-weight: 500; letter-spacing: -.01em; text-wrap: balance; }
  .linie { font-weight: 600; }
  .titel p { margin-top: 2px; font-size: var(--t-text); font-weight: 600; }
  .titel p.ohne { font-weight: 400; color: var(--tinte-2); }
  .gut { color: var(--gut); }
  .zaeh { color: var(--zaeh); }
  .schlecht { color: var(--schlecht); }
  .leise { color: var(--tinte-2); }

  /* Die Fahrt als Linie links der Halte, wie auf der Karte: in der Spalte des Fahrzeugs im Kopf (22 px, Mitte bei 11),
     Zeiten und Namen auf der Flucht des Titels. Jede Zeile ist 24 px hoch plus 4 px oben und unten, die Mitte ihrer
     ersten Zeile liegt also 16 px unter ihrer Oberkante; dort sitzt der Halt. Die Linie geht von Halt zu Halt. */
  .halte { --zeile: 24px; --mitte: calc(4px + var(--zeile) / 2); --x: -19px; margin: 0; padding: 0 0 0 30px; list-style: none; display: grid; grid-template-columns: auto minmax(0, 1fr); column-gap: var(--a-3); font-variant-numeric: tabular-nums; }
  li { position: relative; grid-column: 1 / -1; display: grid; grid-template-columns: subgrid; align-items: baseline; padding: 4px 0; line-height: var(--zeile); }
  li::before { content: ""; position: absolute; z-index: 1; left: calc(var(--x) - 6px); top: calc(var(--mitte) - 6px); width: 12px; height: 12px; border-radius: 50%; background: var(--grund); border: 2px solid var(--tinte); }
  li::after { content: ""; position: absolute; left: calc(var(--x) - 1px); top: var(--mitte); bottom: calc(-1 * var(--mitte)); width: 2px; background: var(--tinte); }
  li:last-child::after { display: none; }
  .weiter li:last-child::after { display: block; bottom: auto; height: var(--a-5); background: linear-gradient(var(--tinte), transparent); }
  .zeiten { display: flex; align-items: baseline; gap: var(--a-2); white-space: nowrap; }
  .zeit { font-weight: 600; }
  .neu { font-size: var(--t-klein); font-weight: 600; }
  .name { overflow-wrap: anywhere; }
  .vorbei { color: var(--tinte-3); }
  .vorbei .zeit { font-weight: 400; }
  .vorbei::before { border-color: var(--tinte-3); }
  .vorbei::after { background: var(--tinte-3); }
  .aus .name, .aus .zeit { text-decoration: line-through; color: var(--tinte-2); }
  .mehr { align-self: flex-start; height: var(--h); padding: 0; border: 0; background: none; color: var(--tinte); font-weight: 500; text-decoration: underline; text-underline-offset: 4px; cursor: pointer; }
  footer { display: flex; flex-direction: column; gap: var(--a-2); margin-top: auto; padding-top: var(--a-2); }
  footer p { font-size: var(--t-klein); }
  a { color: var(--tinte); font-weight: 500; text-underline-offset: 4px; }
</style>
