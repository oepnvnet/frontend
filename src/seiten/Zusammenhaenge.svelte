<script lang="ts">
  import { Entfernungsringe, HundertPunkte, Vergleichssaeulen, Wahl } from "@oepnvnet/style";
  import Laden from "../lib/Laden.svelte";
  import SoGerechnet from "../lib/SoGerechnet.svelte";
  import { holeEinmal } from "../lib/daten.ts";
  import { setze, weg } from "../lib/weg.svelte.ts";
  import { abschnitte, rechnung, type Abschnitt } from "./zusammenhaenge/zusammenhaenge.ts";
  import type { Serverfehler } from "../lib/typen.ts";
  import type { Zusammenhaenge } from "../lib/antworten.ts";

  /**
   * Was Regen, Heimspiele und Ferien mit Verspätungen zu tun haben. Das erste Thema eröffnet die Seite: ein Satz mit hundert
   * Punkten, darunter, wann und wo. Jedes weitere ist ein Satz mit einer Zeichnung daneben. Was der Server nicht belegen
   * kann, kommt nicht vor; ohne jede Aussage steht nur, dass die Tage noch nicht reichen.
   */

  // 404: noch nichts gerechnet, oder ein Server ohne diese Auswertung
  const frage = (): Promise<Zusammenhaenge | null> => holeEinmal("/muster/zusammenhaenge").catch((e: Serverfehler) => {
    if (e.status === 404) return null;
    throw e;
  });

  $effect(() => { document.title = "Zusammenhänge | oepnv.net"; });
</script>

{#snippet wahl(a: Abschnitt)}
  {#if a.arten.length > 1}<Wahl optionen={a.arten} wert={a.art} name={a.wahl} onwahl={(art) => setze({ [a.frage]: art })} />{/if}
{/snippet}

<Laden {frage} zeilen={6}>
  {#snippet children(antwort)}
    {@const themen = abschnitte(antwort, weg.frage)}
    {@const [erstes, ...weitere] = themen}
    {#if !antwort || !erstes}
      <h1 class="leer">Noch sind es zu wenige Tage, um zu sagen, wie Regen, Heimspiele oder Ferien mit Verspätungen zusammenhängen.</h1>
    {:else}
      <section class="erstes">
        <h1>{erstes.satz}</h1>
        {@render wahl(erstes)}
        <HundertPunkte mit={erstes.mit} ohne={erstes.ohne} worte={erstes.worte} />
        {#if erstes.saeulen || erstes.ringe}
          <div class="folgen" class:beide={erstes.saeulen && erstes.ringe}>
            {#if erstes.saeulen}
              <div>
                <h2>{erstes.saeulen.titel}</h2>
                <Vergleichssaeulen werte={erstes.saeulen.werte} name={erstes.saeulen.name} />
              </div>
            {/if}
            {#if erstes.ringe}
              <div class="ort">
                <h2>{erstes.ringe.titel}</h2>
                <Entfernungsringe werte={erstes.ringe.werte} name={erstes.ringe.name} />
                <p class="einheit" aria-hidden="true">{erstes.ringe.einheit}</p>
              </div>
            {/if}
          </div>
        {/if}
      </section>

      {#each weitere as t (t.frage)}
        <section class="weiteres">
          <div class="wort">
            <h2>{t.satz}</h2>
            {@render wahl(t)}
          </div>
          {#if t.saeulen}
            <Vergleichssaeulen werte={t.saeulen.werte} worte={t.worte} name={t.saeulen.name} />
          {:else}
            <HundertPunkte mit={t.mit} ohne={t.ohne} worte={t.worte} />
          {/if}
        </section>
      {/each}

      {@const r = rechnung(antwort)}
      <SoGerechnet>
        <p>Zu spät heißt: mehr als {r.toleranz} Minuten später als im Fahrplan. Gezählt ist jeder Halt vom {r.zeitraum}, für den die tatsächliche Zeit gemeldet wurde.</p>
        {#each r.themen as t}
          <p><b>{t.name}.</b> Verglichen mit: {t.grundlage}.</p>
          <ul>{#each t.zeilen as z}<li>{z}</li>{/each}</ul>
        {/each}
        <p>Hier steht nur, was sich in der ersten und in der zweiten Hälfte des Zeitraums zeigt. Ob Spiel oder Wetter der Grund für die Verspätung ist, sagen die Zahlen nicht.</p>
      </SoGerechnet>
      <p class="quellen">Daten: {#each r.quellen as q, i}{i ? ", " : ""}{#if q.href}<a href={q.href} target="_blank" rel="noopener">{q.name}</a>{:else}{q.name}{/if}{q.lizenz ? ` (${q.lizenz})` : ""}{/each}</p>
    {/if}
  {/snippet}
</Laden>

<style>
  h1 { max-width: 21em; }
  .leer { max-width: 24em; }
  .erstes { display: grid; gap: var(--a-5); justify-items: start; }
  .erstes > :global(.hundert), .folgen { width: 100%; }
  .folgen { display: grid; gap: var(--a-7) var(--a-8); margin-top: var(--a-6); max-width: 760px; }
  .folgen h2 { margin-bottom: var(--a-4); font-size: var(--t-abschnitt); line-height: 1.3; letter-spacing: -.01em; }
  .ort > :global(.ringe) { max-width: 420px; }
  .einheit { margin-top: var(--a-2); max-width: 420px; text-align: center; font-size: var(--t-klein); color: var(--tinte-2); }

  .weiteres { margin-top: calc(var(--a-8) + var(--a-5)); display: grid; gap: var(--a-5); }
  .wort { display: grid; gap: var(--a-5); justify-items: start; align-content: start; }

  @media (min-width: 861px) {
    .folgen.beide { max-width: none; grid-template-columns: minmax(0, 7fr) minmax(0, 5fr); align-items: start; }
    /* So hoch wie die Ringe daneben */
    .folgen.beide :global(.vergleich) { --hoehe: 324px; }
    .weiteres { grid-template-columns: minmax(0, 5fr) minmax(0, 7fr); gap: var(--a-8); align-items: center; }
  }
  @media (max-width: 860px) { .weiteres { margin-top: var(--a-8); } }

  ul { margin: 0; padding: 0; list-style: none; display: grid; gap: var(--a-1); }
  .quellen { margin-top: var(--a-3); font-size: var(--t-klein); color: var(--tinte-2); }
  .quellen a { color: inherit; text-underline-offset: 3px; }
  .quellen a:hover { color: var(--tinte); }
</style>
