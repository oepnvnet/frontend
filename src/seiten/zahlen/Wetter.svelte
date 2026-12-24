<script lang="ts">
  import { prozent, stufe } from "@oepnvnet/style";
  import { messe } from "./messe.ts";

  /**
   * Je Stufe der Wetterwarnung eine Zeile mit einem Punkt beim Anteil pünktlicher Halte. Die senkrechte Linie
   * markiert den Wert ohne Warnung. reihen, basis: aus wetter() in wetter.ts.
   */
  import { pfad } from "../../lib/weg.svelte.ts";
  import type { Wetterreihe } from "./wetter.ts";

  interface Props {
    reihen: Wetterreihe[];
    basis: number;
    von?: string;
    bis?: string;
  }

  /* von, bis: der Zeitraum der Zahlen; ein Klick auf eine Stufe zeigt sie in Erkunden für diesen Zeitraum */
  let { reihen, basis, von = "", bis = "" }: Props = $props();

  let gemessen = $state(0);
  const B = $derived(gemessen || 560);
  const Z = 40, O = 4, U = 44, R = 8;
  const H = $derived(O + reihen.length * Z + U);
  // Platz für den längsten Namen, auf schmalen Schirmen etwas kompakter
  const L = $derived(B < 440 ? 132 : 176);

  // Gleiche Prozentskala wie auf dem Rest der Seite: 60 bis 100 % (oder tiefer), immer bis 100 %
  const achse = $derived.by(() => {
    const w = reihen.map((r) => r.anteil);
    return { von: Math.min(60, Math.max(0, Math.floor((Math.min(...w) - 2) / 10) * 10)), bis: 100 };
  });
  const marken = $derived.by(() => {
    const m: number[] = [];
    const schritt = B < 440 || achse.bis - achse.von > 40 ? 20 : 10;
    for (let p = achse.von; p <= achse.bis; p += schritt) m.push(p);
    return m;
  });
  const x = (p: number) => L + 8 + ((p - achse.von) / (achse.bis - achse.von)) * (B - L - 8 - 52);
  const y = (i: number) => O + Z * (i + 0.5);
</script>

<svg use:messe={(b) => (gemessen = b)} class="bild" viewBox="0 0 {B} {H}" width="100%" role="img" aria-label="Anteil pünktlicher Halte je Stufe der Wetterwarnung">
  {#each marken as m}
    <path class="gitter" class:hundert={m === 100} d="M{x(m)} {O}V{H - U}" />
    <text class="leise" x={x(m)} y={H - 22} text-anchor="middle">{prozent(m)}</text>
  {/each}
  {#if achse.von > 0}<text class="klein" x={L + 8} y={H - 4}>Ausschnitt ab {prozent(achse.von)}</text>{/if}
  <path class="basis" d="M{x(basis)} {O}V{H - U}" />
  {#each reihen as r, i}
    <a class="stufe" href={pfad("erkunden", { von, bis, wetter: r.filter })} aria-label="{r.name}: {prozent(r.anteil, 1)} pünktlich, in Erkunden zeigen">
      <rect class="flaeche" x="0" y={y(i) - 16} width={B} height="32" />
      <text class:fett={r.basis} x="0" y={y(i) + 4.5}>{r.name}</text>
      <circle class={stufe(r.anteil)} cx={x(r.anteil)} cy={y(i)} r={R}><title>{r.name}: {prozent(r.anteil, 1)} pünktlich</title></circle>
    </a>
    <!-- Werte unter der Linie ohne Warnung (oder nah am rechten Rand) stehen links vom Punkt -->
    {@const links = r.anteil < basis || x(r.anteil) + R + 48 > B}
    <text class="wert" x={links ? x(r.anteil) - R - 6 : x(r.anteil) + R + 6} y={y(i) + 4.5} text-anchor={links ? "end" : "start"}>{prozent(r.anteil, 1)}</text>
  {/each}
</svg>

<style>
  .bild { display: block; width: 100%; height: auto; overflow: visible; font-family: inherit; }
  text { font-size: 13px; fill: var(--tinte); }
  text.leise { fill: var(--tinte-2); }
  text.klein { font-size: 12px; fill: var(--tinte-3); }
  text.fett, text.wert { font-weight: 600; }
  text.wert { paint-order: stroke; stroke: var(--grund); stroke-width: 3px; stroke-linejoin: round; }
  .gitter { stroke: var(--linie); stroke-width: 1; }
  .gitter.hundert { stroke: var(--linie-2); stroke-dasharray: 4 4; }
  .basis { stroke: var(--tinte-2); stroke-width: 1.5; stroke-dasharray: 3 4; }
  circle { stroke: var(--grund); stroke-width: 1.5; }
  circle.gut { fill: var(--f-gut); }
  circle.zaeh { fill: var(--f-zaeh); }
  circle.schlecht { fill: var(--f-schlecht); }
  /* Jede Stufe ist ein Verweis nach Erkunden: beim Zeigen hebt sich ihre Zeile leicht ab */
  .stufe { cursor: pointer; }
  .flaeche { fill: transparent; }
  .stufe:hover .flaeche, .stufe:focus-visible .flaeche { fill: var(--flaeche); }
  .stufe:focus-visible { outline: none; }
</style>
