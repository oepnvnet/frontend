<script>
  import { Knopf, Regler, Wahl } from "@oepnvnet/style";
  import Auswerten from "../lib/Auswerten.svelte";
  import Laden from "../lib/Laden.svelte";
  import Tagwahl from "../lib/Tagwahl.svelte";
  import { hole, holeEinmal } from "../lib/daten.js";
  import { setze, weg } from "../lib/weg.svelte.js";
  import { gewaehlterTag, tag as tagVon, tagImSatz } from "../lib/zeit.js";
  import { lageAdresse, lageSatz, minuteAus, ursachenSatz, uhrzeit, zusammen } from "./lage/lage.js";

  /**
   * Lage: wie es zu einem Zeitpunkt im Netz der Züge und S-Bahnen aussah, und warum es an dem Tag hakte.
   * Tag und Uhrzeit stehen in der Adresse; der Regler schreibt die Uhrzeit erst beim Loslassen hinein.
   */
  const WISSEN = [{ wert: "ist", name: "Was geschah" }, { wert: "stand", name: "Wie damals bekannt" }];

  const tag = $derived(gewaehlterTag(weg.frage));
  const heute = $derived(tag === tagVon(0));
  const wissen = $derived(weg.frage.wissen === "stand" ? "stand" : "ist");
  const minute = $derived(minuteAus(weg.frage.zeit, tag));
  // Während des Ziehens zeigt der Regler seine Zeit, gefragt wird erst beim Loslassen
  let gezogen = $state(null);
  const angezeigt = $derived(gezogen ?? minute);

  $effect(() => { document.title = "Lage | oepnv.net"; });

  const frageLage = $derived.by(() => {
    const t = tag, m = minute, w = wissen, lies = heute ? hole : holeEinmal;
    return async () => {
      const [konfig, d] = await Promise.all([holeEinmal("/karte/konfig").catch(() => ({})), lies(lageAdresse(t, m, w))]);
      return { m, satz: lageSatz(zusammen(d), m, konfig.fenster_min ?? 30) };
    };
  });
  const frageTag = $derived.by(() => {
    const t = tag, lies = heute ? hole : holeEinmal;
    return async () => ursachenSatz(await lies("/muster/ursachen", { von: t, bis: t }), tagImSatz(t));
  });

  function lass(e) {
    gezogen = null;
    setze({ zeit: uhrzeit(Number(e.currentTarget.value)) });
  }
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
        <h1>{#each d.satz as [t, fett]}{#if fett}<span class="zahl">{t}</span>{:else}{t}{/if}{/each}</h1>
      {:else}
        <h1>Um {uhrzeit(d.m)} Uhr kam laut Aufzeichnung kein Zug und keine S-Bahn an.</h1>
        <p class="lesen">Eine andere Uhrzeit oder einen anderen Tag wählen.</p>
      {/if}
    {/snippet}
  </Laden></div>
  <Laden frage={frageTag} zeilen={2}>
    {#snippet children(satz)}
      {#if satz}<h2>Warum es hakte</h2><p class="lesen">{satz}</p>{/if}
    {/snippet}
  </Laden>
</div>

<style>
  .steuer { display: flex; flex-wrap: wrap; align-items: flex-end; gap: var(--a-4) var(--a-6); margin-bottom: var(--a-7); }
  .uhr { display: flex; align-items: flex-end; gap: var(--a-3); flex: 1 1 320px; max-width: 480px; }
  .uhr > :global(:first-child) { flex: 1; }
  .lage { max-width: 860px; }
  /* Der Satz zum Zeitpunkt hat seine Höhe, bevor er da ist (drei Zeilen, auf Telefonen fünf) */
  .satz { min-height: calc(3 * 1.14 * var(--t-aussage)); }
  @media (max-width: 640px) { .satz { min-height: calc(5 * 1.14 * var(--t-aussage)); } }
  h1 { max-width: 20em; }
  .zahl { color: var(--tinte); }
  .lage :global(h2) { font-size: var(--t-abschnitt); line-height: 1.3; letter-spacing: -.01em; }
</style>
