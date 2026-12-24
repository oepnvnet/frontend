<script lang="ts">
  import { pfad } from "../../lib/weg.svelte.ts";
  import { prozent, stufe } from "@oepnvnet/style";
  import { messe } from "./messe.ts";
  import { BILD, MASSE, punktbild, type Massname, type Verkehrsmittel } from "./verkehrsmittel.ts";

  interface Props {
    liste: Verkehrsmittel[];
    tag?: string;
    mass?: Massname;
  }

  /**
   * Jedes Verkehrsmittel ein Punkt: nach rechts wie pünktlich, nach oben das gewählte Maß (Fahrten, Strecke je Fahrt
   * und Abstand der Halte in Zehnerstufen, Tempo gleichmäßig).
   * liste: aus verkehrsmittel() in verkehrsmittel.ts. mass: Schlüssel aus MASSE.
   */
  let { liste, tag = "", mass = "fahrten" }: Props = $props();
  // Jedes Verkehrsmittel führt nach Erkunden, mit seinen Gattungen und dem Tag (ohne Tag: heute)
  const ziel = (p: Verkehrsmittel) => pfad("erkunden", { von: tag, bis: tag, gattung: p.gattungen });

  const m = $derived(MASSE[mass] ?? MASSE.fahrten);

  let gemessen = $state(0);
  const B = $derived(gemessen || 560);
  const { L, R } = BILD;
  // Die Namen werden in der Schrift der Seite gemessen, sobald sie geladen ist; ohne Leinwand (Tests) geschätzt
  let schrift = $state(0);
  $effect(() => { document.fonts?.ready.then(() => schrift++); });
  const leinwand = typeof navigator !== "undefined" && !/jsdom/.test(navigator.userAgent) ? document.createElement("canvas").getContext("2d") : null;
  const breite = $derived.by(() => {
    schrift;
    if (!leinwand) return undefined;
    leinwand.font = `600 13px ${getComputedStyle(document.body).fontFamily}`;
    return (t: string) => leinwand.measureText(t).width + 2;
  });
  const bild = $derived(punktbild(liste, mass, B, breite));
  const H = $derived(bild.H);
</script>

<svg use:messe={(b) => (gemessen = b)} class="bild" viewBox="0 0 {B} {H}" width="100%" role="img" aria-label="Verkehrsmittel nach {m.achse} und Anteil pünktlicher Halte">
  {#each bild.achseY.marken as z}
    <path class="gitter" d="M{L} {bild.yMarke(z)}H{B}" />
    <text class="leise" x="0" y={bild.yMarke(z) + 4.5}>{m.stufe(z)}</text>
  {/each}
  <text class="leise" x="0" y="13">{m.achse}</text>
  {#each bild.marken as p}<text class="leise" x={bild.x(p)} y={H - 24} text-anchor="middle">{prozent(p)}</text>{/each}
  {#if bild.achse.von > 0}<text class="leise klein" x="0" y={H - 4}>Ausschnitt ab {prozent(bild.achse.von)}</text>{/if}
  <text class="leise" x={L + (B - L) / 2} y={H - 4} text-anchor="middle">pünktlich</text>
  {#each bild.lage as p (p.name)}
    {#if p.strich}<path class="strich" d="M{p.strich.x1} {p.strich.y1}L{p.strich.x2} {p.strich.y2}" />{/if}
  {/each}
  {#each bild.lage as p (p.name)}
    <a href={ziel(p)} aria-label="{p.name}: {m.text(p)}, {prozent(p.anteil, 1)} pünktlich, in Erkunden zeigen">
      <title>{p.name}: {m.text(p)}, {prozent(p.anteil, 1)} pünktlich</title>
      <circle class={stufe(p.anteil)} cx={p.cx} cy={p.cy} r={R} />
    </a>
  {/each}
  {#each bild.lage as p (p.name)}
    {#if p.tx != null}<a href={ziel(p)} tabindex="-1" aria-hidden="true"><text class="name" x={p.tx} y={p.ty} text-anchor={p.anker}>{p.name}</text></a>{/if}
  {/each}
</svg>

<style>
  .bild { display: block; width: 100%; height: auto; overflow: visible; font-family: inherit; }
  text { font-size: 13px; fill: var(--tinte); }
  text.leise { fill: var(--tinte-2); }
  text.klein { font-size: 12px; fill: var(--tinte-3); }
  text.name { font-weight: 600; paint-order: stroke; stroke: var(--grund); stroke-width: 3px; stroke-linejoin: round; }
  .gitter { stroke: var(--linie); stroke-width: 1; }
  .strich { stroke: var(--tinte-2); stroke-width: 1; }
  circle { stroke: var(--grund); stroke-width: 1.5; }
  a { cursor: pointer; }
  a:hover circle { stroke: var(--tinte); }
  a:hover text.name { text-decoration: underline; }
  a:focus-visible { outline: 2px solid var(--fokus); }
  circle.gut { fill: var(--f-gut); }
  circle.zaeh { fill: var(--f-zaeh); }
  circle.schlecht { fill: var(--f-schlecht); }
</style>
