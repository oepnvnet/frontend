<script>
  import { Fahrzeug, Rundknopf, stufeVerspaetung } from "@oepnvnet/style";
  import { artName, betreiberName, halteliste, minuten, name, verspaetungText, verweis } from "./worte.js";

  /**
   * Das gewählte Fahrzeug neben der Karte: Linie und Ziel, wie spät, die nächsten Halte mit Plan und erwarteter
   * Zeit, ein Verweis auf die Seite des Zugs oder der Linie.
   * fahrzeug: aus der Kachel (sofort da). detail: Antwort von /karte/fahrzeug (kommt nach), fehler: Satz, wenn sie
   * nicht kam. jetzt: Unix-Sekunden. onschliessen: schließt die Tafel.
   */
  let { fahrzeug, detail = null, fehler = "", jetzt, onschliessen, ...rest } = $props();

  const f = $derived(detail ?? fahrzeug);
  const spaet = $derived(verspaetungText(f));
  const halte = $derived(halteliste(detail, jetzt));
  const naechste = $derived(halte.filter((h) => !h.vorbei));
  let alle = $state(false);
  const gezeigt = $derived(alle ? halte : naechste.slice(0, 8));
  const weiter = $derived(verweis(f));
  const betreiber = $derived(betreiberName(f?.betreiber));
  const stufe = $derived(stufeVerspaetung(f?.echtzeit === false ? null : minuten(f?.verspaetung)));
</script>

<section class="tafel" aria-label="Gewähltes Fahrzeug" {...rest}>
  <header>
    <Fahrzeug {stufe} klasse={f?.klasse} art={f?.art} />
    <div class="titel">
      <h2><span class="linie">{name(f)}</span> nach {f?.ziel ?? "…"}</h2>
      <p class={spaet.stufe}>{spaet.text}</p>
    </div>
    <Rundknopf symbol="zu" titel="Schließen" onclick={onschliessen} />
  </header>

  {#if fehler}
    <p class="leise">{fehler}</p>
  {:else if detail}
    <ol class="halte">
      {#each gezeigt as h (h.id + h.plan)}
        <li class:vorbei={h.vorbei} class:aus={h.aus}>
          <span class="zeit">{h.plan}</span>
          <span class="neu {h.stufe}">{h.aus ? "fällt aus" : h.erwartet}</span>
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
  header :global(.fahrzeug) { margin-top: 9px; justify-self: center; }
  .titel { padding-top: 6px; min-width: 0; }
  h2 { font-size: var(--t-abschnitt); line-height: 1.3; font-weight: 500; letter-spacing: -.01em; text-wrap: balance; }
  .linie { font-weight: 600; }
  .titel p { margin-top: 2px; font-size: var(--t-text); font-weight: 600; }
  .titel p.ohne { font-weight: 400; color: var(--tinte-2); }
  .gut { color: var(--gut); }
  .zaeh { color: var(--zaeh); }
  .schlecht { color: var(--schlecht); }
  .leise { color: var(--tinte-2); }

  .halte { margin: 0; padding: 0 0 0 30px; list-style: none; position: relative; font-variant-numeric: tabular-nums; }
  /* Die Fahrt als Linie links der Halte, wie auf der Karte */
  .halte::before { content: ""; position: absolute; left: 10px; top: 14px; bottom: 14px; width: 2px; background: var(--tinte); border-radius: 1px; }
  li { position: relative; display: grid; grid-template-columns: 44px 64px minmax(0, 1fr); align-items: baseline; min-height: 32px; padding: 4px 0; }
  li::before { content: ""; position: absolute; left: -25px; top: 11px; width: 8px; height: 8px; border-radius: 50%; background: var(--grund); border: 2px solid var(--tinte); }
  .zeit { font-weight: 600; }
  .neu { font-size: var(--t-klein); font-weight: 600; }
  .name { overflow-wrap: anywhere; }
  .vorbei { color: var(--tinte-3); }
  .vorbei .zeit { font-weight: 400; }
  .vorbei::before { border-color: var(--tinte-3); }
  .aus .name, .aus .zeit { text-decoration: line-through; color: var(--tinte-2); }
  .mehr { align-self: flex-start; height: var(--h); padding: 0; border: 0; background: none; color: var(--tinte); font-weight: 500; text-decoration: underline; text-underline-offset: 4px; cursor: pointer; }
  footer { display: flex; flex-direction: column; gap: var(--a-2); margin-top: auto; padding-top: var(--a-2); }
  footer p { font-size: var(--t-klein); }
  a { color: var(--tinte); font-weight: 500; text-underline-offset: 4px; }
</style>
