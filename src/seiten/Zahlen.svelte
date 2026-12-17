<script>
  import { Leer } from "@oepnvnet/style";
  import Laden from "../lib/Laden.svelte";
  import Tagwahl from "../lib/Tagwahl.svelte";
  import { weg } from "../lib/weg.svelte.js";
  import { gewaehlterTag, tag as tagVon, tagImSatz } from "../lib/zeit.js";
  import Aufzeichnung from "./zahlen/Aufzeichnung.svelte";
  import Prognosen from "./zahlen/Prognosen.svelte";
  import Stunden from "./zahlen/Stunden.svelte";
  import Verkehrsmittel from "./zahlen/Verkehrsmittel.svelte";
  import Wetter from "./zahlen/Wetter.svelte";
  import Wochentage from "./zahlen/Wochentage.svelte";
  import { holePrognosen, holeStand, holeZahlen, holeZusammenhang } from "./zahlen/fragen.js";
  import { reihen, satzPrognosen } from "./zahlen/prognosen.js";
  import { linien, satzStunden } from "./zahlen/stunden.js";
  import { satzVerkehrsmittel, verkehrsmittel } from "./zahlen/verkehrsmittel.js";
  import { fuerTag } from "./zahlen/text.js";
  import { satzWetter, wetter } from "./zahlen/wetter.js";
  import { satzWochentage, wochentage } from "./zahlen/wochentage.js";

  /**
   * Zahlen zur Aufzeichnung: oben, wie groß sie ist, darunter einzelne Befunde aus den Daten, jeder mit seinem Bild.
   * Verkehrsmittel und Prognosen gelten für den gewählten Tag, die übrigen für die Wochen davor bis zu ihm.
   * Jeder Befund lädt für sich, damit ein langsamer oder fehlender den Rest nicht aufhält.
   */

  const tag = $derived(gewaehlterTag(weg.frage));

  // Laden ruft die Frage nach einem Takt; jede Frage liest ihren Tag hier, damit ein anderer Tag neu lädt
  // Hat der laufende Tag noch zu wenige Fahrten, gilt der letzte volle Tag; der Satz nennt ihn
  const verkehrAm = (t) => holeZahlen(t).then((d) => {
    const liste = verkehrsmittel(d.gattungen);
    return { tag: t, liste, satz: satzVerkehrsmittel(liste, tagImSatz(t), { heute: t === tagVon(0) }) };
  });
  const frageVerkehr = $derived.by(() => {
    const t = tag;
    return async () => {
      const d = await verkehrAm(t);
      return !d.satz && t === tagVon(0) ? verkehrAm(tagVon(-1)) : d;
    };
  });
  const frageWochentage = $derived.by(() => {
    const t = tag;
    return () => holeZahlen(t).then((d) => {
      const w = wochentage(d.tage);
      return w ? { w, satz: satzWochentage(w) } : null;
    });
  });
  const frageStunden = $derived.by(() => {
    const t = tag;
    return () => holeZusammenhang(t).then((d) => {
      const liste = linien(d.woche);
      const satz = satzStunden(liste, d.von, d.bis);
      return satz ? { liste, satz, von: d.von, bis: d.bis } : null;
    });
  });
  const frageWetter = $derived.by(() => {
    const t = tag;
    return () => holeZusammenhang(t).then((d) => {
      const w = wetter(d);
      return w ? { w, satz: satzWetter(w) } : null;
    });
  });
  const prognosenAm = (t) => holePrognosen(t).then((d) => {
    const r = reihen(d);
    return r ? { reihen: r, satz: satzPrognosen(d, tagImSatz(t)) } : null;
  });
  const fragePrognosen = $derived.by(() => {
    const t = tag;
    return async () => (await prognosenAm(t)) ?? (t === tagVon(0) ? prognosenAm(tagVon(-1)) : null);
  });

  $effect(() => {
    document.title = "Zahlen zur Aufzeichnung | oepnv.net";
  });
</script>

<div class="zahlen">
  <div class="kopf">
    <Laden frage={holeStand} zeilen={3}>
      {#snippet children(stand)}<Aufzeichnung {stand} />{/snippet}
    </Laden>
  </div>

  <div class="wahl"><Tagwahl /></div>

  <div class="befunde">
    <section class="befund">
      <Laden frage={frageVerkehr} zeilen={6}>
        {#snippet children(d)}
          {#if d.satz}
            <h2>{d.satz.titel}</h2>
            <p class="satz">{d.satz.satz}</p>
            <div class="bild"><Verkehrsmittel liste={d.liste} tag={d.tag === tagVon(0) ? "" : d.tag} /></div>
          {:else}
            <Leer titel="Für {fuerTag(d.tag)} liegen zu wenige Fahrten mit Echtzeit vor.">Oben einen anderen Tag wählen.</Leer>
          {/if}
        {/snippet}
      </Laden>
    </section>

    <section class="befund">
      <Laden frage={frageWochentage} zeilen={6}>
        {#snippet children(d)}
          {#if d}
            <h2>{d.satz.titel}</h2>
            <p class="satz">{d.satz.satz}</p>
            <div class="bild"><Wochentage spalten={d.w.spalten} beste={d.satz.beste} von={d.w.von} bis={d.w.bis} /></div>
          {/if}
        {/snippet}
      </Laden>
    </section>

    <section class="befund breit">
      <Laden frage={frageStunden} zeilen={6}>
        {#snippet children(d)}
          {#if d}
            <h2>{d.satz.titel}</h2>
            <p class="satz">{d.satz.satz}</p>
            <div class="bild"><Stunden liste={d.liste} von={d.von} bis={d.bis} /></div>
          {/if}
        {/snippet}
      </Laden>
    </section>

    <section class="befund">
      <Laden frage={fragePrognosen} zeilen={5}>
        {#snippet children(d)}
          {#if d}
            <h2>{d.satz.titel}</h2>
            <p class="satz">{d.satz.satz}</p>
            <div class="bild"><Prognosen reihen={d.reihen} /></div>
          {/if}
        {/snippet}
      </Laden>
    </section>

    <section class="befund">
      <Laden frage={frageWetter} zeilen={5}>
        {#snippet children(d)}
          {#if d}
            <h2>{d.satz.titel}</h2>
            <p class="satz">{d.satz.satz}</p>
            <div class="bild"><Wetter reihen={d.w.reihen} basis={d.w.basis} von={d.w.von} bis={d.w.bis} /></div>
          {/if}
        {/snippet}
      </Laden>
    </section>
  </div>
</div>

<style>
  /* Der Platz für die Aufzeichnung steht schon, bevor sie geladen ist: darunter springt nichts */
  .kopf { max-width: calc((100% - var(--a-8)) * 7 / 12 + var(--a-8)); min-height: 272px; }
  @media (max-width: 860px) { .kopf { min-height: 240px; } }
  @media (max-width: 640px) { .kopf { min-height: 232px; } }
  .wahl { margin: var(--a-7) 0 var(--a-6); }

  /* Zwei Befunde nebeneinander, der Tagesverlauf über die ganze Breite; auf schmalen Schirmen untereinander */
  .befunde { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: var(--a-7) var(--a-8); align-items: start; }
  .breit { grid-column: 1 / -1; }
  /* Jeder Befund hat seine Höhe, bevor er geladen ist: Befunde, die später kommen, schieben die anderen nicht */
  .befund:nth-child(1), .befund:nth-child(2), .befund:nth-child(5) { min-height: 360px; }
  .befund.breit { min-height: 384px; }
  .befund:nth-child(4) { min-height: 240px; }
  .befund h2 { font-size: var(--t-abschnitt); line-height: 1.3; letter-spacing: -.01em; }
  .satz { margin-top: var(--a-2); color: var(--tinte-2); max-width: 40em; }
  .bild { margin-top: var(--a-5); }

  @media (max-width: 860px) {
    .kopf { max-width: none; }
    .befunde { grid-template-columns: minmax(0, 1fr); }
  }
  @media (max-width: 640px) {
    .befund:nth-child(1), .befund:nth-child(5) { min-height: 384px; }
    .befund:nth-child(2) { min-height: 448px; }
    .befund:nth-child(4) { min-height: 280px; }
  }
</style>
