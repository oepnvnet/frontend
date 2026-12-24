<script lang="ts">
  import { Balkenliste, Knopf, Regler, Verlauf, Wahl } from "@oepnvnet/style";
  import Auswerten from "../lib/Auswerten.svelte";
  import Laden from "../lib/Laden.svelte";
  import SoGerechnet from "../lib/SoGerechnet.svelte";
  import Tagwahl from "../lib/Tagwahl.svelte";
  import { hole, holeEinmal } from "../lib/daten.ts";
  import { setze, weg } from "../lib/weg.svelte.ts";
  import { gewaehlterTag, tag as tagVon, tagImSatz } from "../lib/zeit.ts";
  import { entstehungZeilen, lageAdresse, lageSatz, minuteAus, stundenDesTags, tagFrage, ursachenZeilen, uhrzeit, zusammen } from "./lage/lage.ts";
  import type { Kartenkonfig } from "../lib/antworten.ts";

  /**
   * Lage: wie es zu einer Uhrzeit bei Zügen und S-Bahnen aussah. Zuerst der Satz zum Zeitpunkt, darunter der Tag
   * Stunde für Stunde (ein Klick auf eine Stunde wählt sie), warum es hakte und wo Verspätung dazukam.
   * Tag und Uhrzeit stehen in der Adresse; der Regler schreibt die Uhrzeit erst beim Loslassen hinein.
   */
  const WISSEN: { wert: "ist" | "stand"; name: string }[] = [{ wert: "ist", name: "Tatsächlich" }, { wert: "stand", name: "Angezeigt" }];

  const tag = $derived(gewaehlterTag(weg.frage));
  const heute = $derived(tag === tagVon(0));
  const wissen = $derived(weg.frage.wissen === "stand" ? "stand" : "ist");
  const minute = $derived(minuteAus(weg.frage.zeit, tag));
  // Während des Ziehens zeigt der Regler seine Zeit, gefragt wird erst beim Loslassen
  let gezogen = $state<number | null>(null);
  const angezeigt = $derived(gezogen ?? minute);

  $effect(() => { document.title = "Lage zu jeder Uhrzeit | oepnv.net"; });

  const frageLage = $derived.by(() => {
    const t = tag, m = minute, w = wissen, lies = heute ? hole : holeEinmal;
    return async () => {
      const [konfig, d] = await Promise.all([holeEinmal("/karte/konfig").catch((): Partial<Kartenkonfig> => ({})), lies(lageAdresse(t, m, w))]);
      return { m, satz: lageSatz(zusammen(d), m, konfig.fenster_min ?? 30) };
    };
  });
  const frageTag = $derived.by(() => {
    const t = tag, lies = heute ? hole : holeEinmal;
    return async () => {
      const [d, u, e] = await Promise.all([
        lies("/erkunden/abfrage", tagFrage(t)).catch(() => null),
        lies("/muster/ursachen", { von: t, bis: t }).catch(() => null),
        lies("/muster/entstehung", { von: t, bis: t, filter: [] }).catch(() => null),
      ]);
      return { stunden: stundenDesTags(d, t), ursachen: ursachenZeilen(u), hinweis: u?.hinweis ?? "", entstehung: entstehungZeilen(e) };
    };
  });

  function lass(e: Event & { currentTarget: HTMLInputElement }) {
    gezogen = null;
    setze({ zeit: uhrzeit(Number(e.currentTarget.value)) });
  }
  const stundeGewaehlt = $derived(`${tag} ${String(Math.floor(angezeigt / 60)).padStart(2, "0")}`);
</script>

<Auswerten />

<div class="steuer">
  <Tagwahl />
  <div class="uhr">
    <Regler min={0} max={1435} schritt={5} wert={angezeigt} onwechsel={(w) => (gezogen = w)} onchange={lass}>Uhrzeit <b>{uhrzeit(angezeigt)}</b></Regler>
    {#if heute && weg.frage.zeit}<Knopf art="text" onclick={() => setze({ zeit: "" })}>Jetzt</Knopf>{/if}
  </div>
  <Wahl optionen={WISSEN} wert={wissen} name="Zeiten" onwahl={(w) => setze({ wissen: w })} />
</div>

<div class="lauf lage">
  <div class="satz"><Laden frage={frageLage} zeilen={2}>
    {#snippet children(d)}
      {#if d.satz}
        <h1>{#each d.satz.kopf as [t, fett]}{#if fett}<span class="zahl">{t}</span>{:else}{t}{/if}{/each}</h1>
        <p class="lesen">{#each d.satz.satz as [t, fett]}{#if fett}<b>{t}</b>{:else}{t}{/if}{/each}</p>
      {:else}
        <h1>Um {uhrzeit(d.m)} Uhr kam kein Zug und keine S-Bahn an.</h1>
        <p class="lesen">Wähl eine andere Uhrzeit oder einen anderen Tag.</p>
      {/if}
    {/snippet}
  </Laden></div>

  <Laden frage={frageTag} zeilen={6}>
    {#snippet children(d)}
      <div class="lauf">
        <h2>{tagImSatz(tag)} Stunde für Stunde</h2>
        <!-- Ein Klick auf eine Stunde wählt sie als Uhrzeit, zur halben Stunde -->
        <Verlauf werte={d.stunden} gewaehlt={d.stunden.some((x) => x.zeit === stundeGewaehlt && x.wert != null) ? stundeGewaehlt : null} onwahl={(s) => setze({ zeit: `${s.zeit.slice(11, 13)}:30` })} />
        {#if d.ursachen.length}
          <h2>Warum es hakte</h2>
          <Balkenliste zeilen={d.ursachen} ordnung="gegeben" bis={100} anzahl={6} />
        {/if}
        {#if d.entstehung.length}
          <h2>Wo am meisten Verspätung dazukam</h2>
          <Balkenliste zeilen={d.entstehung} ordnung="gegeben" anzahl={5} menge="Abschnitte" breit />
        {/if}
      </div>
      <SoGerechnet>
        <p>Der Satz oben zählt Züge und S-Bahnen, die um die gewählte Uhrzeit ankamen. „Angezeigt“ zeigt die Verspätungen so, wie die Anzeigen sie damals kannten, „Tatsächlich“ so, wie es am Ende kam.</p>
        <p>Pünktlich heißt: höchstens 5 Minuten später als im Fahrplan. Stunden mit wenigen Fahrten sind blass, weil sie wenig aussagen.</p>
        {#if d.hinweis}<p>Gründe: {d.hinweis}</p>{/if}
        <p>Verspätung, die dazukam: die Minuten, um die Züge zwischen zwei Halten später wurden, über alle Fahrten des Tages zusammengezählt.</p>
      </SoGerechnet>
    {/snippet}
  </Laden>
</div>

<style>
  .steuer { display: flex; flex-wrap: wrap; align-items: flex-end; gap: var(--a-4) var(--a-6); margin-bottom: var(--a-6); }
  .uhr { display: flex; align-items: flex-end; gap: var(--a-3); flex: 1 1 320px; max-width: 480px; }
  .uhr > :global(:first-child) { flex: 1; }
  .lage { max-width: 860px; }
  /* Der Satz zum Zeitpunkt hat seine Höhe, bevor er da ist */
  .satz { min-height: calc(2 * 1.14 * var(--t-aussage) + 3em); }
  h1 { max-width: 22em; }
  h1 + .lesen { margin-top: var(--a-3); }
  .zahl { color: var(--tinte); }
  .lage :global(h2) { font-size: var(--t-abschnitt); line-height: 1.3; letter-spacing: -.01em; }
</style>
