<script lang="ts">
  import { Fenster, Hinweis, Knopf, Leer, Strecke } from "@oepnvnet/style";
  import { geh, pfad, setze, weg } from "../lib/weg.svelte.ts";
  import Nachfahren from "./verbindung/Nachfahren.svelte";
  import Reiseorte from "./verbindung/Reiseorte.svelte";
  import { fahrtWert, liesFahrt } from "./verbindung/nachfahren.ts";
  import { gemerkt, merke, vergiss } from "./verbindung/strecken.ts";
  import SoGerechnet from "../lib/SoGerechnet.svelte";
  import Abfahrten from "./verbindung/Abfahrten.svelte";
  import Beispiele from "./verbindung/Beispiele.svelte";
  import Frage from "./verbindung/Frage.svelte";
  import { abfahrten, type Abfahrt } from "./verbindung/abfahrten.ts";
  import { adresse, BEISPIEL, gestellt, leseFrage, pruefeFelder, serverFrage, type Reisefrage } from "./verbindung/frage.ts";
  import { anfang, holeReisezeiten, holeReisezeitenEinmal, schreite, tageStand, type Rechenstand } from "./verbindung/rechnung.ts";
  import { grundlage } from "./verbindung/saetze.ts";
  import { kopf, TAGE_WORT, wenigeTage, type Reisekopf } from "./verbindung/rangliste.ts";
  import type { Reisezeiten, Tagesart } from "../lib/antworten.ts";

  /**
   * Reise: „Wann fahre ich am besten los?“ Die Frage steht in der Adresse; steht dort Start und Ziel, rechnet die Seite
   * sofort. Der Server fährt jede Abfahrt an jedem aufgezeichneten Tag nach (GET /reise/zeiten), die Seite fasst das je
   * Zug zusammen, nennt die verlässlichste Abfahrt und zeigt alle als Rangliste.
   */

  /** Eine Rechnung: noch keine, unterwegs, fertig mit ihrer Antwort oder gescheitert. */
  type Lauf = { zustand: "leer"; stand?: undefined } | { zustand: "rechnet"; stand: Rechenstand } | { zustand: "fehler"; fehler: Error; stand?: undefined } | {
    zustand: "fertig"; antwort: Reisezeiten; zeilen: Abfahrt[]; satz: Reisekopf; wenige: string; stand: Rechenstand;
  };

  // Als Text, damit eine Änderung an anderer Stelle der Adresse keine neue Rechnung auslöst
  const schluessel = $derived(JSON.stringify(leseFrage(weg.frage)));
  const frage = $derived<Reisefrage>(JSON.parse(schluessel));
  // Zählt hoch, wenn dieselbe Frage noch einmal gerechnet werden soll
  let versuch = $state(0);
  let lauf = $state<Lauf>({ zustand: "leer" });
  // Die Antwort erscheint, wenn die Scheibe der Strecke am letzten Halt angekommen ist (onziel), nicht schon vorher
  let angekommen = $state(true);
  // Ob die Strecke steht: während der Rechnung und bis die Scheibe ankommt
  const unterwegs = $derived(lauf.zustand === "rechnet" || (lauf.zustand === "fertig" && !angekommen));

  // Ohne eigene Frage rechnet die Seite das erste Beispiel und zeigt seine ganze Antwort
  const beispiel = $derived(!gestellt(frage));
  const aktiv = $derived(beispiel ? BEISPIEL : frage);

  $effect(() => {
    const eigen: Reisefrage = JSON.parse(schluessel);
    const f = gestellt(eigen) ? eigen : BEISPIEL;
    versuch;
    // Start und Ziel sind gleich: das Feld sagt es, zu rechnen gibt es nichts
    if (gestellt(eigen) && pruefeFelder(eigen.von, eigen.nach).nach) { lauf = { zustand: "leer" }; angekommen = true; return; }
    // Eine neue Frage bricht die alte ab; auf dem Server rechnet sie weiter und landet im Zwischenspeicher
    const steuerung = new AbortController();
    let stand = anfang();
    lauf = { zustand: "rechnet", stand };
    angekommen = false;
    // Das Beispiel ändert sich am Tag nicht; seine Antwort gilt für die Sitzung
    (gestellt(eigen) ? holeReisezeiten : holeReisezeitenEinmal)(serverFrage(f), {
      signal: steuerung.signal,
      melde: (s) => {
        stand = schreite(stand, s);
        if (!steuerung.signal.aborted) lauf = { zustand: "rechnet", stand };
      },
    }).then(
      (antwort) => {
        if (steuerung.signal.aborted) return;
        const zeilen = abfahrten(antwort);
        // Die Strecke zeigt alle Tage als nachgefahren und fährt zu Ende; ohne bekannte Tage gibt es nichts zu fahren
        const t = tageStand(stand);
        const voll = t.alle ? { ...stand, tage: Object.fromEntries(Object.keys(stand.tage).map((k) => [k, 1])) } : stand;
        lauf = { zustand: "fertig", antwort, zeilen, satz: kopf(zeilen, antwort, f), wenige: wenigeTage(antwort), stand: voll };
        if (!t.alle) angekommen = true;
      },
      (e) => {
        if (e.name !== "AbortError" && !steuerung.signal.aborted) { lauf = { zustand: "fehler", fehler: e }; angekommen = true; }
      },
    );
    return () => steuerung.abort();
  });

  // Kommt die Scheibe nicht an (Hintergrund-Tab ohne Bilder), steht die Antwort nach drei Sekunden trotzdem da
  $effect(() => {
    if (lauf.zustand !== "fertig" || angekommen) return;
    const uhr = setTimeout(() => (angekommen = true), 3000);
    return () => clearTimeout(uhr);
  });

  function stelle(neu: Reisefrage) {
    if (JSON.stringify(leseFrage(adresse(neu))) === schluessel) versuch++;
    else geh(pfad("verbindung", adresse(neu)));
  }

  // Eine Abfahrt an einem Tag im Einzelnen, aus der Adresse (fahrt=2026-12-16T08:05)
  const fahrt = $derived(liesFahrt(weg.frage.fahrt));
  const fahrtHref = (tag: string, ab: string) => pfad("verbindung", { ...(beispiel ? {} : adresse(frage)), fahrt: fahrtWert(tag, ab) });
  const langTag = (t: string) => new Date(t + "T12:00:00Z").toLocaleDateString("de-DE", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });

  // Meine Strecken: die gestellte Frage in diesem Browser merken
  let merkStand = $state(0);
  let merkFehler = $state("");
  const istGemerkt = $derived.by(() => { merkStand; return gestellt(frage) && gemerkt(frage); });
  function schalteMerken() {
    merkFehler = istGemerkt ? vergiss(frage) : merke(frage);
    merkStand++;
  }

  const tageWort = (art: Tagesart) => (TAGE_WORT[art] ?? TAGE_WORT.alle)[1];
  // Dass es noch wenige Tage sind, sagt die Seite selbst (wenigeTage); den Satz des Servers dazu zeigt sie nicht noch einmal
  const hinweise = (d: { antwort: Reisezeiten }) => (d.antwort.hinweise ?? []).filter((h) => !h.startsWith("Die Aussage beruht auf"));
  // Was Vorleser hören: dass gerechnet wird und dann die Antwort, nicht jede Zeile des Bildes
  const ansage = $derived(unterwegs ? "oepnv.net fährt die Abfahrten nach." : lauf.zustand === "fertig" ? lauf.satz.teile.map(([t]) => t).join("") : "");

  $effect(() => {
    document.title = gestellt(frage) ? `${frage.von} nach ${frage.nach}: wann am besten losfahren | oepnv.net` : "Wann fahre ich am besten los? | oepnv.net";
  });
</script>

<!-- Solange die Strecke fährt, ist die Seite einen Bildschirm hoch: der Fuß steht nicht im Bild und springt nicht, wenn die Antwort kommt -->
<div class="reise" class:unterwegs>
  <h1>Wann fahre ich am besten los?</h1>
  <Frage {frage} onfrage={stelle} />

  <p class="ansage" aria-live="polite">{ansage}</p>
  <div class="antwort">
    {#if beispiel}
      <p class="beispiel">Zum Beispiel <b>{BEISPIEL.von} → {BEISPIEL.nach}</b>, werktags von 6 bis 9 Uhr. Trag oben deine eigene Strecke ein.</p>
    {/if}
    {#if unterwegs}
      {@const t = tageStand(lauf.stand!)}
      <div class="lauf-anzeige">
        <Strecke gesamt={t.alle} fertig={t.fertig} name="oepnv.net fährt die Abfahrten nach" onziel={() => (angekommen = true)}>
          {#if t.alle}{t.fertig} von {t.alle} {tageWort(aktiv.tage)} nachgefahren{:else}Start und Ziel werden gesucht{/if}
        </Strecke>
      </div>
    {:else if lauf.zustand === "fehler"}
      <Leer titel={lauf.fehler.message} fehler>
        {#snippet aktion()}<Knopf art="zweit" onclick={() => versuch++}>Noch einmal versuchen</Knopf>{/snippet}
      </Leer>
    {:else if lauf.zustand === "fertig"}
      {@const d = lauf}
      <div class="kopfsatz">
        {#if !beispiel && d.antwort.von?.name && d.antwort.nach?.name}<Reiseorte von={d.antwort.von} nach={d.antwort.nach} zu={(rolle, name) => pfad("verbindung", { ...adresse(frage), [rolle]: name })} />{/if}
        <h2>{#each d.satz.teile as [text, stufe]}{#if stufe}<span class={stufe}>{text}</span>{:else}{text}{/if}{/each}</h2>
        {#if d.satz.warum}<p class="warum">{d.satz.warum}</p>{/if}
        {#if d.wenige && d.satz.art !== "keine"}<Hinweis art="vorsicht">{d.wenige}</Hinweis>{/if}
      </div>
      {#if d.satz.art === "keine"}
        <p class="lesen">Wähl oben eine andere Uhrzeit, andere Tage oder andere Orte.</p>
      {:else}
        {#if !beispiel}
          <div class="merken">
            <Knopf art="text" onclick={schalteMerken}>{istGemerkt ? "Aus „Meine Strecken“ entfernen" : "Strecke merken"}</Knopf>
            {#if merkFehler}<span class="leise" role="alert">{merkFehler}</span>{/if}
          </div>
        {/if}
        {#each hinweise(d) as h}<Hinweis art="vorsicht">{h}</Hinweis>{/each}
        <div class="bild">
          <Abfahrten zeilen={d.zeilen} tage={d.antwort.tage?.length ?? 0} beste={d.satz.beste} tagesart={d.antwort.tagesart} {fahrtHref} />
          {#if d.antwort.stichprobe}<p class="dazwischen">Zwischen diesen Abfahrten fahren noch weitere. Verglichen ist etwa alle {d.antwort.raster_min} Minuten eine.</p>{/if}
        </div>
        <SoGerechnet>
          <p>{grundlage(d.antwort)}</p>
          <p>oepnv.net fährt jede Abfahrt in der gewählten Zeit an jedem dieser Tage nach, mit den tatsächlichen Zeiten aller Züge und Umstiege. Pünktlich heißt: höchstens 5 Minuten später am Ziel als im Fahrplan. Ausgefallen ist ein Zug auch, wenn er dort nicht hielt, wo du ein- oder aussteigst.</p>
          <p>Oben stehen die Abfahrten, die am häufigsten pünktlich waren; eine, die an fünf von fünf Tagen pünktlich war, steht vor einer mit drei von drei. Bei Gleichstand steht vorn, wer meist weniger zu spät kam, dann, wer am schlechtesten Tag weniger zu spät kam. Wer an einem Tag den Anschluss verpasste, steht hinter allen anderen. Der Ring ist die Ankunft laut Plan, der Punkt die übliche, der Strich reicht bis zur spätesten. Die Farben der Tage sind die der Abfahrtstafel: grün pünktlich, gelb bis 9 Minuten später, rot ab 10 Minuten.</p>
        </SoGerechnet>
      {/if}
    {/if}
    {#if beispiel && !unterwegs}<div class="weitere"><Beispiele ohne={BEISPIEL} /></div>{/if}
  </div>
</div>

{#if fahrt}
  <Fenster offen={true} titel="{langTag(fahrt.tag)}, ab {fahrt.ab}" onzu={() => setze({ fahrt: "" })}>
    <Nachfahren von={aktiv.von} nach={aktiv.nach} {fahrt} />
  </Fenster>
{/if}

<style>
  .reise > h1 { margin-bottom: var(--a-5); }
  .beispiel { font-size: var(--t-klein); color: var(--tinte-2); }
  .beispiel b { color: var(--tinte); font-weight: 600; }
  .antwort > .weitere { margin-top: var(--a-7); }
  .antwort { margin-top: var(--a-5); max-width: 880px; }
  .antwort > :global(* + *) { margin-top: var(--a-4); }
  .antwort > .bild { margin-top: var(--a-6); }
  .dazwischen { margin-top: var(--a-4); color: var(--tinte-2); }
  .kopfsatz { display: grid; gap: var(--a-3); }
  h2 { font-size: clamp(22px, 1.4vw + 14px, 28px); line-height: 1.2; max-width: 24em; }
  .warum { color: var(--tinte-2); max-width: 40em; text-wrap: pretty; }
  .kopfsatz :global(.hinweis) { max-width: 40em; font-size: var(--t-klein); color: var(--tinte-2); }
  .ansage { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
  .merken { display: flex; flex-wrap: wrap; align-items: center; gap: var(--a-2) var(--a-4); margin-left: -6px; }
  .merken .leise { font-size: var(--t-klein); color: var(--tinte-2); }
  .lauf-anzeige { max-width: 640px; }
  .reise.unterwegs { min-height: 100dvh; }
  @media (max-width: 860px) {
    .antwort { margin-top: var(--a-6); }
  }
</style>
