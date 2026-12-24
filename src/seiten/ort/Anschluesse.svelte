<script lang="ts">
  import { beschrifte, type Anschlusspunkt } from "./anschluss.ts";

  interface Props {
    punkte: Anschlusspunkt[];
    von?: number;
    bis?: number;
  }

  /**
   * Jedes Linienpaar ein Punkt: nach rechts die Minuten zum Umsteigen laut Plan, nach oben wie viele von zehn
   * Umstiegen hielten. punkte: aus punkte() in anschluss.ts. von, bis: Minuten am Rand der Achse.
   */
  let { punkte, von = 0, bis = 30 }: Props = $props();

  // Das Bild ist so breit wie sein Platz, damit Schrift und Punkte überall gleich groß sind; ohne Messung 460
  let svg = $state<SVGSVGElement>();
  let gemessen = $state(0);
  $effect(() => {
    if (!svg || typeof ResizeObserver === "undefined") return;
    const w = new ResizeObserver(([e]) => (gemessen = e.contentRect.width));
    w.observe(svg);
    return () => w.disconnect();
  });
  const B = $derived(Math.round(gemessen) || 460);
  const H = 244, L = 72, O = 12, U = 56;
  const x = (m: number) => L + 10 + ((Math.max(von, Math.min(bis, m)) - von) / (bis - von)) * (B - L - 20);
  const y = (w: number) => O + ((10 - w) / 10) * (H - U - O);
  const MARKEN_Y = [0, 5, 10];
  const marken = $derived([5, 10, 15, 20, 25, 30].filter((m) => m >= von && m <= bis && (B > 360 || m % 10 === 0 || m === 5)));
  const lage = $derived(beschrifte(punkte, x, y, B));
</script>

<svg bind:this={svg} class="anschluesse" viewBox="0 0 {B} {H}" width="100%" role="img" aria-label="Umsteigezeit laut Plan und wie viele von zehn Anschlüssen hielten, je Linienpaar">
  {#each MARKEN_Y as w}
    <path class="gitter" d="M{L} {y(w)}H{B}" />
    <text class="leise" x="0" y={y(w) + 4.5}>{w} von 10</text>
  {/each}
  {#each marken as m}<text class="leise" x={x(m)} y={H - 26} text-anchor="middle">{m}</text>{/each}
  <text class="leise" x={L + (B - L) / 2} y={H - 4} text-anchor="middle">Minuten zum Umsteigen</text>
  {#each lage as p (p.titel)}
    <a href={p.href} aria-label={p.titel}>
      <title>{p.titel}</title>
      <circle class={p.stufe} cx={p.cx} cy={p.cy} r="6" />
      {#if p.beschriftet}
        <text class="name" x={p.links ? p.cx - 12 : p.cx + 12} y={p.cy + 4.5} text-anchor={p.links ? "end" : "start"}>{p.name}</text>
      {/if}
    </a>
  {/each}
</svg>

<style>
  .anschluesse { display: block; width: 100%; height: auto; overflow: visible; font-family: inherit; }
  text { font-size: 13px; fill: var(--tinte); font-variant-numeric: tabular-nums; }
  text.leise { fill: var(--tinte-2); }
  text.name { font-weight: 600; paint-order: stroke; stroke: var(--grund); stroke-width: 3px; stroke-linejoin: round; }
  .gitter { stroke: var(--linie); stroke-width: 1; }
  circle { stroke: var(--grund); stroke-width: 1.5; }
  a { cursor: pointer; }
  a:hover circle { stroke: var(--tinte); }
  a:focus-visible { outline: 2px solid var(--fokus); }
  circle.gut { fill: var(--f-gut); }
  circle.zaeh { fill: var(--f-zaeh); }
  circle.schlecht { fill: var(--f-schlecht); }
</style>
