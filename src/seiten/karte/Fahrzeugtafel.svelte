<script lang="ts">
  import { Fahrzeug, Symbol, stufeVerspaetung } from "@oepnvnet/style";
  import Tafelrahmen from "./Tafelrahmen.svelte";
  import { artName, betreiberName, fahrtAusfall, halteliste, minuten, name, verspaetungText, verweis } from "./worte.ts";
  import type { HTMLAttributes } from "svelte/elements";
  import type { Fahrzeugdetail, Fahrzeugkopf } from "../../lib/antworten.ts";

  interface Props extends HTMLAttributes<HTMLElement> {
    fahrzeug: Fahrzeugkopf;
    detail?: Fahrzeugdetail | null;
    fehler?: string;
    jetzt: number;
    onschliessen: () => void;
    onlinie?: (linieSeite: string) => void;
  }

  /**
   * Das gewählte Fahrzeug neben der Karte: Linie und Ziel, wie spät, die nächsten Halte mit Plan und erwarteter
   * Zeit, ein Verweis auf die Seite des Zugs oder der Linie.
   * fahrzeug: aus der Kachel (sofort da). detail: Antwort von /karte/fahrzeug (kommt nach), fehler: Satz, wenn sie
   * nicht kam. jetzt: Unix-Sekunden. onschliessen: schließt die Tafel. onlinie: zeigt die ganze
   * Linie auf der Karte; fehlt, wenn der Server das nicht kann.
   */
  let { fahrzeug, detail = null, fehler = "", jetzt, onschliessen, onlinie, ...rest }: Props = $props();

  const f = $derived(detail ?? fahrzeug);
  const spaet = $derived(verspaetungText(f));
  const ausfall = $derived(fahrtAusfall(detail, jetzt));
  const halte = $derived(halteliste(detail, jetzt));
  const naechste = $derived(halte.filter((h) => !h.vorbei));
  let alle = $state(false);
  const gezeigt = $derived(alle ? halte : naechste.slice(0, 8));
  // Kommen nach dem letzten gezeigten Halt noch weitere, läuft die Linie unter ihm aus
  const weiterNach = $derived(!alle && naechste.length > gezeigt.length);
  const weiter = $derived(verweis(f));
  const betreiber = $derived(betreiberName(f?.betreiber));
  const stufe = $derived(ausfall ? "schlecht" as const : stufeVerspaetung(f?.echtzeit === false ? null : minuten(f?.verspaetung)));
</script>

<Tafelrahmen name="Gewähltes Fahrzeug" {onschliessen} {...rest}>
  {#snippet marke()}<Fahrzeug {stufe} klasse={f?.klasse} art={f?.art} />{/snippet}
  {#snippet titel()}<span class:gestrichen={ausfall}>{name(f)} <span class="nach">nach {f?.ziel_name ?? f?.ziel ?? "…"}</span></span>{/snippet}
  {#snippet unter()}{#if ausfall}<p class="spaet schlecht ausfall"><Symbol name="ausfall" />{ausfall}</p>{:else}<p class="spaet {spaet.stufe}">{spaet.text}</p>{/if}{/snippet}

  {#if fehler}
    <p class="leise">{fehler}</p>
  {:else if detail}
    <ol class="halte" class:weiter={weiterNach}>
      {#each gezeigt as h (h.id + h.plan)}
        <li class:vorbei={h.vorbei} class:aus={h.aus} class:mit-kreuz={h.aus && !ausfall}>
          {#if h.aus && !ausfall}<span class="kreuz"><Symbol name="ausfall" groesse="klein" /></span>{/if}
          <span class="zeiten"><span class="zeit">{h.plan}</span>{#if h.erwartet && !h.aus}<span class="neu {h.stufe}">{h.erwartet}</span>{/if}</span>
          <span class="name">{h.name}</span>
          {#if h.aus && !ausfall}<span class="nicht">hält nicht</span>{/if}
        </li>
      {/each}
    </ol>
    {#if halte.length > gezeigt.length || alle}
      <button class="verweis" onclick={() => (alle = !alle)}>{alle ? "Nur die nächsten Halte" : `Alle ${halte.length} Halte`}</button>
    {/if}
  {:else}
    <p class="leise">Die Halte laden …</p>
  {/if}

  {#snippet fuss()}
    {#if betreiber}<p>{artName(f.art)} von {betreiber}</p>{/if}
    {#if onlinie && f?.linie_seite}<button class="verweis" onclick={() => onlinie(f.linie_seite!)}>Ganze Linie {f.linie} zeigen</button>{/if}
    {#if weiter}<a href={weiter.href}>{weiter.text}</a>{/if}
  {/snippet}
</Tafelrahmen>

<style>
  .nach { font-weight: 500; }
  .spaet { font-size: var(--t-text); font-weight: 600; }
  .spaet.ohne { font-weight: 400; color: var(--tinte-2); }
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
  .aus .name, .aus .zeit, .gestrichen { text-decoration: line-through; text-decoration-thickness: 2px; color: var(--tinte-2); }
  .nicht { grid-column: 2; font-weight: 600; color: var(--schlecht); }
  .vorbei .nicht { color: var(--tinte-3); }
  /* Ein ausgelassener Halt ist auf der Linie ein Kreuz statt eines Rings, wie auf der Karte */
  .kreuz { position: absolute; z-index: 1; left: calc(var(--x) - 8px); top: calc(var(--mitte) - 8px); display: grid; border-radius: 50%; background: var(--grund); color: var(--schlecht); }
  .mit-kreuz::before { display: none; }
  .vorbei .kreuz { color: var(--tinte-3); }
  .ausfall { display: flex; align-items: center; gap: var(--a-1); }
  .spaet.ausfall { color: var(--schlecht); }
</style>
