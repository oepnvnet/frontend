<script lang="ts">
  import { Fahrt, Knopf, Suche } from "@oepnvnet/style";
  import Laden from "../../lib/Laden.svelte";
  import { pfad } from "../../lib/weg.svelte.ts";
  import { FELD_AB, fahrt, fertig, hatMehr, ladeStunde, mehrText, siebe, zugAnDerTafel, zugName, ZUERST, type Stundenstand, type Tafelwahl, type Verkehrswahl } from "./tafel.ts";
  import type { Holen } from "../../lib/daten.ts";

  interface Props {
    ort: string;
    stunden: { tag: string; stunde: number }[];
    art: Tafelwahl["art"];
    verkehr: Verkehrswahl;
    lies: Holen;
  }

  /**
   * Die Tafel für drei Stunden: je Stunde die ersten Fahrten, auf Wunsch alle. An großen Bahnhöfen sind das Hunderte: dann
   * bleibt die Überschrift der Stunde beim Scrollen stehen, und ein Feld siebt nach Linie oder Ziel.
   * stunden: [{ tag, stunde }], in den letzten 24 Stunden können sie über Mitternacht reichen.
   * ort, art ("ab" oder "an"), verkehr (Schlüssel aus VERKEHR). lies(adresse): holt eine Seite vom Server.
   */
  let { ort, stunden, art, verkehr, lies }: Props = $props();

  const wahl = $derived({ ort, art, verkehr });
  // Ob die Tafel schon einmal Fahrten zeigte; dann behalten leere Stunden ihren Platz
  let schonVoll = $state(false);
  // Je Stelle der drei Stunden die meisten Zeilen, die sie bisher zeigte: so hoch bleibt sie. Eine Stunde nimmt so
  // nur den Platz, den sie gebraucht hat, und schrumpft nicht, wenn jemand Ankunft oder Bus und Tram wählt
  // Kein Zustand: die Höhe folgt dem, was gerade gezeichnet wird, und löst selbst nichts aus
  const hoch: number[] = [], mehrHoch: number[] = [];
  function merkeHoehe(i: number, n: number, mehr: boolean) {
    hoch[i] = Math.max(hoch[i] ?? 0, n);
    mehrHoch[i] = Math.max(mehrHoch[i] ?? 0, mehr ? 1 : 0);
    return { reihen: hoch[i], mehr: mehrHoch[i] };
  }
  const marke = (tag: string, s: number) => `${ort}|${tag}|${art}|${verkehr}|${s}`;

  // Stunden, die jemand ganz sehen will, und was dafür nachgeladen wurde
  let voll = $state<Partial<Record<string, Stundenstand>>>({});
  let offen = $state<Partial<Record<string, boolean>>>({});
  let laedt = $state<Partial<Record<string, boolean>>>({});
  let fehler = $state<Partial<Record<string, string>>>({});
  let gesucht = $state<Partial<Record<string, string>>>({});

  let schmal = $state(typeof matchMedia === "function" && matchMedia("(max-width: 640px)").matches);
  $effect(() => {
    if (typeof matchMedia !== "function") return;
    const m = matchMedia("(max-width: 640px)");
    const neu = () => (schmal = m.matches);
    m.addEventListener("change", neu);
    return () => m.removeEventListener("change", neu);
  });

  // Laden ruft die Frage erst nach einem Takt; deshalb liest sie ihre Werte hier, und jede Änderung ergibt eine neue Frage
  const frage = $derived.by(() => {
    const w = wahl, drei = stunden, l = lies;
    return () => Promise.all(drei.map(({ tag: t, stunde: s }) => ladeStunde(l, w, t, s).then((stand) => ({ t, s, stand, art: w.art }))))
      .then((g) => { if (g.some((x) => x.stand.zeilen.length)) schonVoll = true; return g; });
  });

  async function umschalten(t: string, s: number, stand: Stundenstand, knoten: Element) {
    const k = marke(t, s);
    if (offen[k]) {
      offen[k] = false;
      // Wer weit unten zuklappt, bleibt bei seiner Stunde
      const oben = knoten.closest(".stunde");
      if (oben && oben.getBoundingClientRect().top < 0) oben.scrollIntoView({ block: "start" });
      return;
    }
    if (!fertig(voll[k] ?? stand)) {
      laedt[k] = true;
      fehler[k] = "";
      try {
        voll[k] = await ladeStunde(lies, wahl, t, s, { alle: true, stand: voll[k] ?? stand });
      } catch (e) {
        fehler[k] = (e as Error).message;
        return;
      } finally {
        laedt[k] = false;
      }
    }
    offen[k] = true;
  }
</script>

<Laden {frage} zeilen={8}>
  {#snippet children(geladen)}
    <!-- Fährt in keiner der Stunden etwas, ist jede nur eine Zeile hoch. Hatte die Tafel schon Fahrten (jemand hat
         danach Bus und Tram gewählt), bleibt ihr Platz, damit die Seite beim Wechsel nicht springt -->
    {@const alleLeer = !schonVoll && geladen.every(({ t, s, stand }) => !(voll[marke(t, s)] ?? stand).zeilen.length)}
    <div class="tafel" class:alleLeer>
      {#each geladen as { t, s, stand, art: a }, i (t + s)}
        {@const k = marke(t, s)}
        {@const ganz = voll[k] ?? stand}
        {@const zeilen = offen[k] ? siebe(ganz.zeilen, gesucht[k] ?? "") : ganz.zeilen.slice(0, ZUERST)}
        {@const platz = merkeHoehe(i, Math.min(zeilen.length, ZUERST), hatMehr(ganz))}
        <section class="stunde" aria-label="{s} Uhr">
          <div class="uhr" class:klebt={offen[k]}>
            <h3>{s} Uhr</h3>
            {#if offen[k] && ganz.zeilen.length >= FELD_AB}
              <div class="sieb"><Suche bind:wert={() => gesucht[k] ?? "", (w) => (gesucht[k] = w)} name="Fahrten um {s} Uhr nach Linie oder Ziel" platzhalter="Linie oder Ziel" /></div>
            {/if}
          </div>
          <div class="inhalt" class:leer={alleLeer} style:--reihen={platz.reihen} style:--mehr={platz.mehr}>
            {#if ganz.zeilen.length}
              <div class="fahrten">
                {#each zeilen as z (z.soll + z.linie + z.nummer + z.richtung)}
                  {@const name = zugName(z)}
                  {#if name}
                    <a class="zug" href={pfad("zug", name)} title="{zugAnDerTafel(z)}: Pünktlichkeit der letzten vier Wochen"><Fahrt {...fahrt(z)} einzeilig={!schmal} /></a>
                  {:else}
                    <div class="zug"><Fahrt {...fahrt(z)} einzeilig={!schmal} /></div>
                  {/if}
                {:else}
                  <p class="leise">Um {s} Uhr passt keine Fahrt zu „{gesucht[k]}“.</p>
                {/each}
              </div>
              {#if hatMehr(ganz)}
                <div class="mehr">
                  <Knopf art="text" laedt={laedt[k]} aria-expanded={!!offen[k]} onclick={(e) => umschalten(t, s, stand, e.currentTarget as Element)}>
                    {mehrText(ganz, s, a, offen[k])}
                  </Knopf>
                  {#if fehler[k]}<p class="fehler" role="alert">{fehler[k]}</p>{/if}
                </div>
              {/if}
            {:else}
              <p class="leise">{a === "an" ? "In dieser Stunde kam hier nichts an." : "In dieser Stunde fuhr hier nichts ab."}</p>
            {/if}
          </div>
        </section>
      {/each}
    </div>
  {/snippet}
</Laden>

<style>
  .stunde { display: grid; gap: var(--a-2); padding: var(--a-4) 0; border-top: 1px solid var(--linie); }
  .stunde:first-child { border-top: 0; padding-top: var(--a-2); }
  .uhr { display: flex; align-items: center; gap: var(--a-4); min-height: 20px; }
  .uhr h3 { flex: none; font-size: var(--t-klein); font-weight: 600; line-height: 20px; letter-spacing: 0; color: var(--tinte-2); font-variant-numeric: tabular-nums; }
  /* Eine offene Stunde kann viele Bildschirme lang sein: ihre Uhrzeit und das Feld bleiben oben stehen */
  .klebt { position: sticky; z-index: 2; top: 0; margin: 0 calc(-1 * var(--a-2)); padding: var(--a-2); background: var(--grund); }
  .sieb { flex: 1; min-width: 0; max-width: 320px; }
  /* Jede Stunde ist so hoch wie die meisten Fahrten, die sie bisher zeigte (höchstens acht, ZUERST), und der Verweis
     auf alle, wenn es ihn gab: Wechselt die Wahl
     (Ankunft, Bus und Tram), bleiben die Stunden an ihrem Platz */
  .inhalt { min-height: calc(var(--reihen, 8) * (var(--h) + 2px) + var(--mehr, 1) * var(--h)); display: grid; align-content: start; }
  /* Fährt in keiner Stunde etwas, ist jede Stunde eine Zeile hoch: sonst stünden unter den Sätzen leere Flächen */
  .inhalt.leer { min-height: 0; padding-top: var(--a-1); }
  /* Eine Spalte, von oben nach unten in der Reihenfolge der Abfahrt; jede Fahrt führt zu ihrem Zug */
  .fahrten { display: grid; grid-template-columns: minmax(0, 1fr); gap: 2px; }
  .zug { display: block; min-height: var(--h); padding: 6px var(--a-2); margin: 0 calc(-1 * var(--a-2)); border-radius: 10px; color: inherit; text-decoration: none; }
  a.zug:hover { background: var(--flaeche); }
  a.zug:focus-visible { outline: 2px solid var(--tinte); outline-offset: -2px; }
  .mehr { margin: var(--a-1) 0 0 -6px; }
  .fehler { color: var(--schlecht); font-size: var(--t-klein); margin-left: 6px; }
  @media (max-width: 640px) {
    .inhalt { min-height: calc(var(--reihen, 8) * 50px + var(--mehr, 1) * var(--h)); }
  }
</style>
