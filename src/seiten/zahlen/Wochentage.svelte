<script lang="ts">
  import { prozent, stufe } from "@oepnvnet/style";
  import { messe } from "./messe.ts";

  /**
   * Je Wochentag eine Spalte: jeder Tag ein Punkt, von links nach rechts in zeitlicher Folge, der Strich ist das Mittel.
   * Unter der Spalte Wochentag und Mittel. spalten: aus wochentage() in wochentage.ts. beste: Index der besten Spalte.
   */
  import { pfad } from "../../lib/weg.svelte.ts";
  import type { Wochenspalte } from "./wochentage.ts";

  interface Props {
    spalten: Wochenspalte[];
    beste?: number;
    von?: string;
    bis?: string;
  }

  /* Ein Klick auf einen Tag zeigt seinen Überblick, einer auf den Wochentag ihn in Erkunden (von, bis: der Zeitraum) */
  let { spalten, beste = -1, von = "", bis = "" }: Props = $props();

  let gemessen = $state(0);
  const B = $derived(gemessen || 560);
  const H = 264, L = 44, O = 10, U = 60;

  const alle = $derived(spalten.flatMap((s) => s.tage.map((t) => t.anteil)));
  // Gleiche Prozentskala wie auf dem Rest der Seite: 60 bis 100 % (oder tiefer, falls ein Tag darunter liegt)
  const achse = $derived({ von: Math.min(60, Math.max(0, Math.floor((Math.min(...alle) - 2) / 10) * 10)), bis: 100 });
  const marken = $derived.by(() => {
    const m: number[] = [];
    const schritt = achse.bis - achse.von > 40 ? 20 : 10;
    for (let p = achse.von; p <= achse.bis; p += schritt) m.push(p);
    return m;
  });
  const y = (p: number) => O + ((achse.bis - p) / (achse.bis - achse.von)) * (H - U - O);
  const spalte = $derived((B - L) / 7);
  const mitte = (i: number) => L + spalte * (i + 0.5);
  // Die Tage einer Spalte nebeneinander auf 60 Prozent ihrer Breite
  const xTag = (i: number, k: number, n: number) => mitte(i) + (n > 1 ? (k / (n - 1) - 0.5) * spalte * 0.6 : 0);
  const titel = (t: { tag: string; anteil: number }) => new Date(t.tag + "T12:00:00Z").toLocaleDateString("de-DE", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }) + ": " + prozent(t.anteil, 1) + " pünktlich";
</script>

<svg use:messe={(b) => (gemessen = b)} class="bild" viewBox="0 0 {B} {H}" width="100%" role="img" aria-label="Pünktlichkeit jedes Tages, nach Wochentag geordnet">
  {#each marken as m}
    <path class="gitter" class:hundert={m === 100} d="M{L} {y(m)}H{B}" />
    <text class="leise" x="0" y={y(m) + 4.5}>{prozent(m)}</text>
  {/each}
  {#each spalten as s, i}
    {#each s.tage as t, k}
      <a class="punkt" href={pfad("ueberblick", { tag: t.tag })} aria-label={titel(t)}><circle class={stufe(t.anteil)} cx={xTag(i, k, s.tage.length)} cy={y(t.anteil)} r="4"><title>{titel(t)}</title></circle></a>
    {/each}
    <path class="mittel" d="M{mitte(i) - spalte * 0.36} {y(s.mittel)}H{mitte(i) + spalte * 0.36}" />
    <a class="wochentag" href={pfad("erkunden", { von, bis, wochentag: s.name })} aria-label="{s.adverb} in Erkunden zeigen"><text class="tag" class:fett={i === beste} x={mitte(i)} y={H - 40} text-anchor="middle">{s.kurz}</text></a>
    <text class="leise" x={mitte(i)} y={H - 22} text-anchor="middle">{prozent(s.mittel)}</text>
  {/each}
  {#if achse.von > 0}<text class="klein" x={L} y={H - 4}>Ausschnitt ab {prozent(achse.von)}</text>{/if}
</svg>

<style>
  .bild { display: block; width: 100%; height: auto; overflow: visible; font-family: inherit; }
  text { font-size: 13px; fill: var(--tinte); }
  text.leise { fill: var(--tinte-2); }
  text.klein { font-size: 12px; fill: var(--tinte-3); }
  text.fett { font-weight: 600; }
  .gitter { stroke: var(--linie); stroke-width: 1; }
  .gitter.hundert { stroke: var(--linie-2); stroke-dasharray: 4 4; }
  .mittel { stroke: var(--tinte); stroke-width: 3; stroke-linecap: round; }
  circle { stroke: var(--grund); stroke-width: 1; }
  circle.gut { fill: var(--f-gut); }
  circle.zaeh { fill: var(--f-zaeh); }
  circle.schlecht { fill: var(--f-schlecht); }
  /* Tage und Wochentage sind Verweise: beim Zeigen wächst der Punkt, der Wochentag wird unterstrichen */
  .punkt, .wochentag { cursor: pointer; }
  .punkt:hover circle, .punkt:focus-visible circle { r: 6; }
  .wochentag:hover .tag, .wochentag:focus-visible .tag { text-decoration: underline; }
  .punkt:focus-visible, .wochentag:focus-visible { outline: none; }
</style>
