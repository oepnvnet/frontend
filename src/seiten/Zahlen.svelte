<script lang="ts">
  import { Balkenliste, Leer, Wahl, prozent, stufe } from "@oepnvnet/style";
  import Laden from "../lib/Laden.svelte";
  import Platz from "../lib/Platz.svelte";
  import SoGerechnet from "../lib/SoGerechnet.svelte";
  import Tagwahl from "../lib/Tagwahl.svelte";
  import { setze, weg } from "../lib/weg.svelte.ts";
  import { gewaehlterTag, tag as tagVon, tagImSatz } from "../lib/zeit.ts";
  import Aufzeichnung from "./zahlen/Aufzeichnung.svelte";
  import Prognosen from "./zahlen/Prognosen.svelte";
  import Stunden from "./zahlen/Stunden.svelte";
  import Verkehrsmittel from "./zahlen/Verkehrsmittel.svelte";
  import Wetter from "./zahlen/Wetter.svelte";
  import Wochentage from "./zahlen/Wochentage.svelte";
  import { holePrognosen, holeStand, holeZahlen, holeZusammenhang, rechnetNoch } from "./zahlen/fragen.ts";
  import { messe } from "./zahlen/messe.ts";
  import { reihen, satzPrognosen } from "./zahlen/prognosen.ts";
  import { linien, satzStunden } from "./zahlen/stunden.ts";
  import { MASSE, drittelBild, hoehe, laengen, massAus, mitStrecke, satzVerkehrsmittel, verkehrsmittel, type Massname } from "./zahlen/verkehrsmittel.ts";
  import { fuerTag, tageMitZeiten } from "./zahlen/text.ts";
  import { satzWetter, wetter } from "./zahlen/wetter.ts";
  import { satzWochentage, wochentage } from "./zahlen/wochentage.ts";
  import type { Zahlen as ServerZahlen } from "../lib/antworten.ts";

  /**
   * Zahlen zur Aufzeichnung: oben, wie groß sie ist, darunter einzelne Befunde aus den Daten, jeder mit seinem Bild.
   * Verkehrsmittel und Prognosen gelten für den gewählten Tag, die übrigen für die Wochen davor bis zu ihm.
   * Jeder Befund lädt für sich, damit ein langsamer oder fehlender den Rest nicht aufhält.
   */

  const tag = $derived(gewaehlterTag(weg.frage));

  // Rechnet die Auskunft die Längen der Fahrten noch, fragen die Teile mit Längen nach ein paar Sekunden erneut; bis dahin
  // zeigen sie, was ohne Längen geht (nur die Fahrten), oder nichts. Höchstens NACHFRAGEN Mal je Seite.
  const NACHFRAGEN = 6, WARTEN = 4000;
  let nachfrage = $state(0);
  let gefragt = 0, wartet = false;
  function vielleichtSpaeter(d: ServerZahlen) {
    if (!rechnetNoch(d) || wartet || gefragt >= NACHFRAGEN) return;
    wartet = true;
    gefragt++;
    setTimeout(() => { wartet = false; nachfrage++; }, WARTEN);
  }
  const zahlenAm = (t: string) => holeZahlen(t).then((d) => { vielleichtSpaeter(d); return d; });

  // Laden ruft die Frage nach einem Takt; jede Frage liest ihren Tag hier, damit ein anderer Tag neu lädt
  // Hat der laufende Tag noch zu wenige Fahrten, gilt der letzte volle Tag; der Satz nennt ihn
  const verkehrAm = (t: string) => zahlenAm(t).then((d) => {
    const liste = verkehrsmittel(d.gattungen);
    return { tag: t, liste, strecke: mitStrecke(liste), satz: satzVerkehrsmittel(liste, tagImSatz(t), { heute: t === tagVon(0) }) };
  });
  // Wogegen die Pünktlichkeit steht (gegen= in der Adresse); ohne Strecke vom Server gibt es nur die Fahrten
  const gegen = $derived(massAus(weg.frage.gegen));
  const WAHL = (Object.entries(MASSE) as [Massname, (typeof MASSE)[Massname]][]).map(([wert, m]) => ({ wert, name: m.wahl }));
  const frageLaengen = $derived.by(() => {
    const t = tag;
    nachfrage;
    return async () => {
      const am = (x: string) => zahlenAm(x).then((d) => ({
        tag: x,
        l: laengen(d.laengen_stufen, tagImSatz(x), { heute: x === tagVon(0) }),
        drittel: drittelBild(d.drittel, tagImSatz(x), { heute: x === tagVon(0) }),
      }));
      const d = await am(t);
      return !d.l && t === tagVon(0) ? am(tagVon(-1)) : d;
    };
  });
  const frageVerkehr = $derived.by(() => {
    const t = tag;
    nachfrage;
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
  // Der Server antwortet für sein ganzes Fenster; der Satz nennt es erst ab dem ersten Tag mit gemeldeten Zeiten
  const zusammenhangAb = (t: string) => Promise.all([holeZusammenhang(t), holeZahlen(t)]).then(([d, z]) => {
    const tage = tageMitZeiten(z.tage), erster = tage[0]?.tag ?? d.von;
    return { d: { ...d, von: erster > d.von ? erster : d.von }, tage };
  });
  const frageStunden = $derived.by(() => {
    const t = tag;
    return () => zusammenhangAb(t).then(({ d, tage }) => {
      const liste = linien(d.woche, tage);
      const satz = satzStunden(liste, d.von, d.bis);
      return satz ? { liste, satz, von: d.von, bis: d.bis } : null;
    });
  });
  const frageWetter = $derived.by(() => {
    const t = tag;
    return () => zusammenhangAb(t).then(({ d }) => {
      const w = wetter(d);
      return w ? { w, satz: satzWetter(w) } : null;
    });
  });
  const prognosenAm = (t: string) => holePrognosen(t).then((d) => {
    const r = reihen(d);
    return r ? { reihen: r, satz: satzPrognosen(d, tagImSatz(t))! } : null;
  });
  const fragePrognosen = $derived.by(() => {
    const t = tag;
    return async () => (await prognosenAm(t)) ?? (t === tagVon(0) ? prognosenAm(tagVon(-1)) : null);
  });

  // Je Befund die längste Überschrift und der längste Satz, die dort üblicherweise stehen: so viel Platz hat er, auch bevor er
  // geladen ist. Die Bilder darunter sind immer gleich hoch.
  const TEXTE = {
    verkehr: ["Am pünktlichsten waren Intercity und Eurocity", "Am 23. Dezember waren bisher Intercity und Eurocity zu 97 Prozent pünktlich, der Regionalexpress nur zu 78."],
    wochentage: ["Donnerstags waren Bus und Bahn am pünktlichsten", "Vom 26. November bis 23. Dezember waren donnerstags im Schnitt 96 Prozent der Halte pünktlich, mittwochs nur 88."],
    stunden: ["Werktags waren Bus und Bahn um 17 Uhr am unpünktlichsten, freitags schon um 13 Uhr", "Vom 26. November bis 23. Dezember waren montags bis donnerstags zwischen 17 und 18 Uhr nur 88 Prozent der Halte pünktlich, am Wochenende zur selben Zeit 93."],
    prognosen: ["Fünf Minuten vorher stimmte die Anzeige bei fast allen Halten auf 3 Minuten genau", "Am 23. Dezember, 30 Minuten vor der Ankunft, waren es 8 von 10. Im Schnitt kamen Bus und Bahn 1 bis 2 Minuten später als angezeigt."],
    wetter: ["Erst bei markanten Warnungen kamen Bus und Bahn deutlich öfter zu spät", "Vom 26. November bis 23. Dezember waren ohne Warnung des Wetterdienstes 94 Prozent der Halte pünktlich, bei markanten Warnungen 88. Am unpünktlichsten war es bei der Warnung „GLATTEIS“: 83,1 Prozent."],
    laengen: ["Je länger die Fahrt, desto später?", "Nein, eher umgekehrt. Am 23. Dezember waren bisher auf Fahrten bis 10 km 96 Prozent der Halte pünktlich, auf Fahrten über 100 km 78."],
    drittel: ["Vom Anfang bis zum Ende der Fahrt bleibt die Pünktlichkeit fast gleich", "Am 23. Dezember waren Bus und Bahn bisher im ersten Drittel einer Fahrt bei 96 Prozent der Halte pünktlich, im letzten bei 93."],
  } satisfies Record<string, [titel: string, satz: string]>;
  const VORAB = Array.from({ length: 5 }, (_, i) => ({ name: String(i), wert: 0 }));
  const VORAB_PROGNOSEN = [30, 15, 5].map((vor) => ({ vor, genau1: 60, bis3: 20, mehr: 20 }));
  let breiteVerkehr = $state(0);
  // Ein Befund ohne Daten fällt weg, und der nächste rückt auf: darum erscheint jeder erst, wenn alle vor ihm feststehen
  let da = $state([false, false, false, false, false]);

  $effect(() => {
    document.title = "Zahlen zu Bus und Bahn | oepnv.net";
  });
</script>

{#snippet text(titel: string, satz: string, [langerTitel, langerSatz]: string[])}
  <!-- Der Platz gilt für beide zusammen: ist die Überschrift kürzer, rückt der Satz auf, und das Bild bleibt, wo es ist -->
  <div class="text">
    <div>{#if titel}<h2>{titel}</h2><p class="satz">{satz}</p>{/if}</div>
    <div aria-hidden="true"><div class="titel"><Platz laengster={langerTitel} /></div><p class="satz"><Platz laengster={langerSatz} /></p></div>
  </div>
{/snippet}
{#snippet balken(t: string[], zeilen: number)}
  {@render text("", "", t)}
  <div class="bild"><Balkenliste zeilen={VORAB.slice(0, zeilen)} ordnung="gegeben" bis={100} /></div>
  <SoGerechnet><p></p></SoGerechnet>
{/snippet}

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
        {#snippet platz()}
          {@render text("", "", TEXTE.verkehr)}
          <div class="gegen"><Wahl optionen={WAHL} wert="fahrten" name="" /></div>
          <div class="bild" use:messe={(b) => (breiteVerkehr = b)} style:height="{hoehe(breiteVerkehr || 560)}px"></div>
          <SoGerechnet><p></p></SoGerechnet>
        {/snippet}
        {#snippet children(d)}
          {#if d.satz}
            {@const mass = d.strecke ? gegen : "fahrten"}
            {@const s = satzVerkehrsmittel(d.liste, tagImSatz(d.tag), { heute: d.tag === tagVon(0), mass })!}
            {@render text(s.titel, s.satz, TEXTE.verkehr)}
            {#if d.strecke}
              <div class="gegen">
                <Wahl optionen={WAHL} wert={mass} name="Pünktlichkeit nach" onwahl={(w) => setze({ gegen: w === "fahrten" ? "" : w })} />
              </div>
            {/if}
            <div class="bild"><Verkehrsmittel liste={d.liste} {mass} tag={d.tag === tagVon(0) ? "" : d.tag} /></div>
            {#if d.strecke}
              <SoGerechnet>
                <p>Pünktlich heißt: höchstens 5 Minuten später als im Fahrplan. Gezählt ist jeder Halt, für den die tatsächliche Zeit gemeldet wurde.</p>
                <p>Strecke je Fahrt ist die geplante Länge vom ersten bis zum letzten Halt, entlang der Gleise und Straßen, wo sie bekannt sind, sonst in Luftlinie von Halt zu Halt. Abstand der Halte ist diese Strecke geteilt durch die Abschnitte zwischen zwei Halten. Tempo ist die Strecke geteilt durch die Fahrzeit laut Fahrplan von der ersten Abfahrt bis zur letzten Ankunft, die Halte eingerechnet.</p>
                <p>Die Überschrift nennt einen Zusammenhang nur, wenn die Verkehrsmittel nach dem gewählten Wert und nach ihrer Pünktlichkeit fast in derselben Reihenfolge stehen (für Fachleute: Rangkorrelation nach Spearman von mindestens 0,6).</p>
              </SoGerechnet>
            {/if}
          {:else}
            <Leer titel="Für {fuerTag(d.tag)} wurden zu wenige tatsächliche Zeiten gemeldet.">Wähl oben einen anderen Tag.</Leer>
          {/if}
        {/snippet}
      </Laden>
    </section>

    <section class="befund">
      <Laden frage={frageWochentage} zeilen={6} bind:da={da[0]}>
        {#snippet platz()}{@render text("", "", TEXTE.wochentage)}<div class="bild" style:height="264px"></div>{/snippet}
        {#snippet children(d)}
          {#if d}
            {@render text(d.satz.titel, d.satz.satz, TEXTE.wochentage)}
            <div class="bild"><Wochentage spalten={d.w.spalten} beste={d.satz.beste} von={d.w.von} bis={d.w.bis} /></div>
          {:else}<span class="ohne"></span>{/if}
        {/snippet}
      </Laden>
    </section>

    <section class="befund breit">
      <Laden frage={frageStunden} zeilen={6} wartet={!da[0]} bind:da={da[1]}>
        {#snippet platz()}{@render text("", "", TEXTE.stunden)}<div class="bild" style:height="264px"></div>{/snippet}
        {#snippet children(d)}
          {#if d}
            {@render text(d.satz.titel, d.satz.satz, TEXTE.stunden)}
            <div class="bild"><Stunden liste={d.liste} von={d.von} bis={d.bis} /></div>
          {:else}<span class="ohne"></span>{/if}
        {/snippet}
      </Laden>
    </section>

    <section class="befund">
      <Laden frage={fragePrognosen} zeilen={5} wartet={!da[1]} bind:da={da[2]}>
        {#snippet platz()}{@render text("", "", TEXTE.prognosen)}<div class="bild"><Prognosen reihen={VORAB_PROGNOSEN} /></div>{/snippet}
        {#snippet children(d)}
          {#if d}
            {@render text(d.satz.titel, d.satz.satz, TEXTE.prognosen)}
            <div class="bild"><Prognosen reihen={d.reihen} /></div>
          {:else}<span class="ohne"></span>{/if}
        {/snippet}
      </Laden>
    </section>

    <section class="befund">
      <Laden frage={frageWetter} zeilen={5} wartet={!da[2]} bind:da={da[3]}>
        {#snippet platz()}{@render text("", "", TEXTE.wetter)}<div class="bild" style:height="248px"></div>{/snippet}
        {#snippet children(d)}
          {#if d}
            {@render text(d.satz.titel, d.satz.satz, TEXTE.wetter)}
            <div class="bild"><Wetter reihen={d.w.reihen} basis={d.w.basis} von={d.w.von} bis={d.w.bis} /></div>
          {:else}<span class="ohne"></span>{/if}
        {/snippet}
      </Laden>
    </section>

    <!-- Zuletzt: kennt der Server die Längen nicht, fällt der Befund weg, und nichts darunter rückt nach -->
    <section class="befund">
      <Laden frage={frageLaengen} zeilen={5} wartet={!da[3]} bind:da={da[4]}>
        {#snippet platz()}{@render balken(TEXTE.laengen, 5)}{/snippet}
        {#snippet children(d)}
          {#if d.l}
            {@render text(d.l.titel, d.l.satz, TEXTE.laengen)}
            <div class="bild"><Balkenliste zeilen={d.l.zeilen.map((z) => ({ ...z, stufe: stufe(z.wert) }))} ordnung="gegeben" bis={100} format={(w) => prozent(w)} /></div>
            <SoGerechnet>
              <p>Gezählt sind alle Halte des Tages, für die die tatsächliche Zeit gemeldet wurde. Pünktlich heißt: höchstens 5 Minuten später als im Fahrplan. Die Länge einer Fahrt ist ihre geplante Strecke vom ersten bis zum letzten Halt; eine Fahrt von genau 20 km zählt zu „20 bis 50 km“.</p>
            </SoGerechnet>
          {:else}<span class="ohne"></span>{/if}
        {/snippet}
      </Laden>
    </section>
    <section class="befund">
      <Laden frage={frageLaengen} zeilen={5} wartet={!da[4]}>
        {#snippet platz()}{@render balken(TEXTE.drittel, 3)}{/snippet}
        {#snippet children(d)}
          {#if d.drittel}
            {@render text(d.drittel.titel, d.drittel.satz, TEXTE.drittel)}
            <div class="bild"><Balkenliste zeilen={d.drittel.zeilen.map((z) => ({ ...z, stufe: stufe(z.wert) }))} ordnung="gegeben" bis={100} format={(w) => prozent(w)} /></div>
            <SoGerechnet>
              <p>Jede Fahrt ist nach der Zahl ihrer Halte in drei Teile geteilt: das erste Drittel der Halte, das mittlere und das letzte. Gezählt sind Halte, für die die tatsächliche Zeit gemeldet wurde.</p>
            </SoGerechnet>
          {:else}<span class="ohne"></span>{/if}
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
  /* Ein Befund ohne Daten verschwindet ganz; der nächste halbe rückt in seine Lücke, statt sie frei zu lassen */
  .befunde { grid-auto-flow: dense; }
  .befund:has(> .ohne) { display: none; }
  /* Wer noch auf einen Befund vor sich wartet, ist unsichtbar und wird es erst, nachdem er an seinen Platz gerückt ist */
  .befund { transition: visibility 0s .05s; }
  .befund:has(> :global(.platz.wartet)) { visibility: hidden; transition: none; }
  .befund h2, .titel { font-size: var(--t-abschnitt); font-weight: 600; line-height: 1.3; letter-spacing: -.01em; }
  .titel { text-wrap: balance; }
  .text { display: grid; }
  .text > div { grid-area: 1 / 1; }
  .satz { margin-top: var(--a-2); color: var(--tinte-2); max-width: 40em; }
  .bild { margin-top: var(--a-5); }
  .gegen { margin-top: var(--a-5); }

  @media (max-width: 860px) {
    .kopf { max-width: none; }
    .befunde { grid-template-columns: minmax(0, 1fr); }
  }
</style>
