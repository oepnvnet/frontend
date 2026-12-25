<script lang="ts">
  import { Balkenliste, Knopf, Regler, Verlauf, Wahl } from "@oepnvnet/style";
  import Auswerten from "../lib/Auswerten.svelte";
  import Laden from "../lib/Laden.svelte";
  import Platz from "../lib/Platz.svelte";
  import SoGerechnet from "../lib/SoGerechnet.svelte";
  import Tagwahl from "../lib/Tagwahl.svelte";
  import { hole, holeEinmal } from "../lib/daten.ts";
  import { setze, weg } from "../lib/weg.svelte.ts";
  import { gewaehlterTag, tag as tagVon, tagImSatz } from "../lib/zeit.ts";
  import {
    entstehungZeilen, fensterMitte, lageAdresse, lageSatz, letzteMinute, minuteAus, LAENGSTE, stundenDesTags, tagFrage, ursachenZeilen, uhrzeit, VERKEHR, verkehrAus, verkehrFilter, zusammen,
  } from "./lage/lage.ts";
  import { tagMitten } from "./ort/kopf.ts";
  import type { Kartenkonfig } from "../lib/antworten.ts";

  /**
   * Lage: wie es zu einer Uhrzeit bei Zügen, Trams oder Bussen aussah. Zuerst der Satz zum Zeitpunkt, darunter der Tag
   * Stunde für Stunde (ein Klick auf eine Stunde wählt sie), warum es hakte und wo Verspätung dazukam.
   * Tag, Uhrzeit und Verkehrsmittel stehen in der Adresse; heute endet der Regler bei jetzt, er schreibt die Uhrzeit erst beim Loslassen hinein.
   */
  const WISSEN: { wert: "ist" | "stand"; name: string }[] = [{ wert: "ist", name: "Tatsächlich" }, { wert: "stand", name: "Angezeigt" }];

  const tag = $derived(gewaehlterTag(weg.frage));
  const heute = $derived(tag === tagVon(0));
  const wissen = $derived(weg.frage.wissen === "stand" ? "stand" : "ist");
  const verkehr = $derived(verkehrAus(weg.frage.verkehr));
  const minute = $derived(minuteAus(weg.frage.zeit, tag));
  const letzte = $derived(letzteMinute(tag));
  // Während des Ziehens zeigt der Regler seine Zeit, gefragt wird erst beim Loslassen
  let gezogen = $state<number | null>(null);
  const angezeigt = $derived(gezogen ?? minute);

  $effect(() => { document.title = "Lage zu jeder Uhrzeit | oepnv.net"; });

  const frageLage = $derived.by(() => {
    const t = tag, m = minute, w = wissen, v = verkehr, lies = heute ? hole : holeEinmal;
    return async () => {
      const konfig = await holeEinmal("/karte/konfig").catch((): Partial<Kartenkonfig> => ({}));
      const fenster = konfig.fenster_min ?? 30, mitte = fensterMitte(m, t, fenster);
      return { m, v, satz: lageSatz(zusammen(await lies(lageAdresse(t, mitte, w, v))), m, fenster, { mitte, was: v.was }) };
    };
  });
  // Jeder Teil des Tages lädt für sich: scheitert einer, sagt er es, und die anderen stehen trotzdem da
  const frageStunden = $derived.by(() => { const t = tag, v = verkehr, lies = heute ? hole : holeEinmal; return async () => ({ t, stunden: stundenDesTags(await lies("/erkunden/abfrage", tagFrage(t, v)), t) }); });
  const frageGruende = $derived.by(() => { const t = tag, v = verkehr, lies = heute ? hole : holeEinmal; return async () => ({ t, zeilen: v.gruende ? ursachenZeilen(await lies("/muster/ursachen", { von: t, bis: t })) : [] }); });
  const frageEntstehung = $derived.by(() => { const t = tag, v = verkehr, lies = heute ? hole : holeEinmal; return async () => ({ t, zeilen: entstehungZeilen(await lies("/muster/entstehung", { von: t, bis: t, filter: verkehrFilter(v) })) }); });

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
    <Regler min={0} max={letzte} schritt={5} wert={angezeigt} onwechsel={(w) => (gezogen = w)} onchange={lass}>Uhrzeit <b>{uhrzeit(angezeigt)}</b></Regler>
    {#if heute && weg.frage.zeit}<Knopf art="text" onclick={() => setze({ zeit: "" })}>Jetzt</Knopf>{/if}
  </div>
  <Wahl optionen={VERKEHR} wert={verkehr.wert} name="Verkehrsmittel" onwahl={(w) => setze({ verkehr: w })} />
  <Wahl optionen={WISSEN} wert={wissen} name="Zeiten" onwahl={(w) => setze({ wissen: w })} />
</div>

<div class="lauf lage">
  <div><Laden frage={frageLage} zeilen={2}>
    {#snippet platz()}
      <h1><Platz laengster={LAENGSTE.kopf} /></h1>
      <p class="lesen"><Platz laengster={LAENGSTE.satz} /></p>
    {/snippet}
    {#snippet children(d)}
      {#if d.satz}
        <h1><Platz laengster={LAENGSTE.kopf}>{#each d.satz.kopf as [t, fett]}{#if fett}<span class="zahl">{t}</span>{:else}{t}{/if}{/each}</Platz></h1>
        <p class="lesen"><Platz laengster={LAENGSTE.satz}>{#each d.satz.satz as [t, fett]}{#if fett}<b>{t}</b>{:else}{t}{/if}{/each}</Platz></p>
      {:else}
        <h1>Um {uhrzeit(d.m)} Uhr kam {d.v.keiner} an.</h1>
        <p class="lesen">Wähl eine andere Uhrzeit oder einen anderen Tag.</p>
      {/if}
    {/snippet}
  </Laden></div>

  <div class="teil lauf">
    <Laden frage={frageStunden} zeilen={6}>
      {#snippet children({ t, stunden })}
        <h2>{tagImSatz(t)} Stunde für Stunde</h2>
        <!-- Ein Klick auf eine Stunde wählt sie als Uhrzeit, zur halben Stunde -->
        <Verlauf werte={stunden} gewaehlt={stunden.some((x) => x.zeit === stundeGewaehlt && x.wert != null) ? stundeGewaehlt : null} onwahl={(s) => setze({ zeit: `${s.zeit.slice(11, 13)}:30` })} />
      {/snippet}
    </Laden>
  </div>
  <!-- Gründe und Abschnitte gelten für den ganzen Tag, nicht für die Uhrzeit oben: die Überschriften nennen ihn -->
  {#if verkehr.gruende}<div class="teil gruende lauf">
    <Laden frage={frageGruende} zeilen={6}>
      {#snippet children({ t, zeilen })}
        {#if zeilen.length}
          <h2>Warum es {tagMitten(t)} hakte</h2>
          <Balkenliste {zeilen} ordnung="gegeben" bis={100} anzahl={6} />
        {:else}
          <span class="nichts"></span>
        {/if}
      {/snippet}
    </Laden>
  </div>{/if}
  <Laden frage={frageEntstehung} zeilen={5}>
    {#snippet children({ t, zeilen })}
      {#if zeilen.length}
        <h2>Wo {tagMitten(t)} am meisten Verspätung dazukam</h2>
        <Balkenliste {zeilen} ordnung="gegeben" anzahl={5} menge="Abschnitte" breit />
      {/if}
    {/snippet}
  </Laden>
  <SoGerechnet>
    <p>Oben ist jeder Halt um die gewählte Uhrzeit gezählt, alle Fahrten zusammen. „Angezeigt“ zeigt die Verspätungen so, wie die Anzeigen sie damals kannten, „Tatsächlich“ so, wie es am Ende kam.</p>
    <p>Pünktlich heißt: höchstens 5 Minuten später als im Fahrplan. Stunden, in denen kaum etwas hielt, bleiben ohne Säule.</p>
    {#if verkehr.gruende}<p>Gründe nennt nur die Deutsche Bahn, für ihre Züge; ein Zug kann mehrere Gründe haben.</p>{/if}
    <p>Verspätung, die dazukam: die Minuten, um die sie zwischen zwei Halten später wurden, über alle Fahrten des Tages zusammengezählt.</p>
  </SoGerechnet>
</div>

<style>
  .steuer { display: flex; flex-wrap: wrap; align-items: flex-end; gap: var(--a-4) var(--a-6); margin-bottom: var(--a-6); }
  .uhr { display: flex; align-items: flex-end; gap: var(--a-3); flex: 1 1 240px; max-width: 480px; }
  .uhr > :global(:first-child) { flex: 1; }
  .lage { max-width: 860px; }
  /* Der Tag und die Gründe laden für sich und halten ihren Platz frei: was darunter steht, springt nicht, wenn sie kommen */
  .teil { margin-top: var(--a-7); min-height: 188px; }
  .gruende { min-height: 299px; }
  @media (max-width: 640px) { .gruende { min-height: 440px; } }
  .teil:has(.nichts) { min-height: 0; margin-top: 0; }
  h1 { max-width: 22em; }
  h1 + .lesen { margin-top: var(--a-3); }
  .zahl { color: var(--tinte); }
  .lage :global(h2) { font-size: var(--t-abschnitt); line-height: 1.3; letter-spacing: -.01em; }
</style>
