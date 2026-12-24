<script lang="ts">
  import { Balkenliste, Leer, Wahl, prozent, stufe } from "@oepnvnet/style";
  import Laden from "../lib/Laden.svelte";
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
  import { reihen, satzPrognosen } from "./zahlen/prognosen.ts";
  import { linien, satzStunden } from "./zahlen/stunden.ts";
  import { MASSE, drittelBild, laengen, massAus, mitStrecke, satzVerkehrsmittel, verkehrsmittel, type Massname } from "./zahlen/verkehrsmittel.ts";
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

  $effect(() => {
    document.title = "Zahlen zu Bus und Bahn | oepnv.net";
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
            {@const mass = d.strecke ? gegen : "fahrten"}
            {@const s = satzVerkehrsmittel(d.liste, tagImSatz(d.tag), { heute: d.tag === tagVon(0), mass })!}
            <h2>{s.titel}</h2>
            <p class="satz">{s.satz}</p>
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
      <Laden frage={frageWochentage} zeilen={6}>
        {#snippet children(d)}
          {#if d}
            <h2>{d.satz.titel}</h2>
            <p class="satz">{d.satz.satz}</p>
            <div class="bild"><Wochentage spalten={d.w.spalten} beste={d.satz.beste} von={d.w.von} bis={d.w.bis} /></div>
          {:else}<span class="ohne"></span>{/if}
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
          {:else}<span class="ohne"></span>{/if}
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
          {:else}<span class="ohne"></span>{/if}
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
          {:else}<span class="ohne"></span>{/if}
        {/snippet}
      </Laden>
    </section>

    <!-- Zuletzt: ohne Längen vom Server bleibt hier nichts stehen, und nichts darunter rückt nach -->
    <section class="befund laengen">
      <Laden frage={frageLaengen} zeilen={5}>
        {#snippet children(d)}
          {#if d.l}
            <h2>{d.l.titel}</h2>
            <p class="satz">{d.l.satz}</p>
            <div class="bild"><Balkenliste zeilen={d.l.zeilen.map((z) => ({ ...z, stufe: stufe(z.wert) }))} ordnung="gegeben" bis={100} format={(w) => prozent(w)} /></div>
            <SoGerechnet>
              <p>Gezählt sind alle Halte des Tages, für die die tatsächliche Zeit gemeldet wurde. Pünktlich heißt: höchstens 5 Minuten später als im Fahrplan. Die Länge einer Fahrt ist ihre geplante Strecke vom ersten bis zum letzten Halt; eine Fahrt von genau 20 km zählt zu „20 bis 50 km“.</p>
            </SoGerechnet>
          {:else}<span class="ohne"></span>{/if}
        {/snippet}
      </Laden>
    </section>
    <section class="befund laengen">
      <Laden frage={frageLaengen} zeilen={5}>
        {#snippet children(d)}
          {#if d.drittel}
            <h2>{d.drittel.titel}</h2>
            <p class="satz">{d.drittel.satz}</p>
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
  /* Jeder Befund hat seine Höhe, bevor er geladen ist: Befunde, die später kommen, schieben die anderen nicht */
  .befund:nth-child(1), .befund:nth-child(2), .befund:nth-child(5) { min-height: 360px; }
  .befund.breit { min-height: 384px; }
  .befund:nth-child(4) { min-height: 240px; }
  /* Länge der Fahrt: nur da, wenn der Server sie kennt; ohne sie bleibt kein leerer Platz vor dem Fuß */
  .befund.laengen { min-height: 0; }
  .befund.laengen:not(:has(*)) { display: none; }
  .befund h2 { font-size: var(--t-abschnitt); line-height: 1.3; letter-spacing: -.01em; }
  .satz { margin-top: var(--a-2); color: var(--tinte-2); max-width: 40em; }
  .bild { margin-top: var(--a-5); }
  .gegen { margin-top: var(--a-5); }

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
