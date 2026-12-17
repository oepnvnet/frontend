<script>
  import { pfad } from "../../lib/weg.svelte.js";
  import { prozent, stufe } from "@oepnvnet/style";
  import { zahl } from "../../lib/zeit.js";
  import { messe } from "./messe.js";
  import { beschrifte } from "./verkehrsmittel.js";

  /**
   * Jedes Verkehrsmittel ein Punkt: nach rechts wie pünktlich, nach oben wie viele Fahrten (in Zehnerstufen).
   * liste: aus verkehrsmittel() in verkehrsmittel.js.
   */
  let { liste, tag = "" } = $props();
  // Jedes Verkehrsmittel führt nach Erkunden, mit seinen Gattungen und dem Tag (ohne Tag: heute)
  const ziel = (p) => pfad("erkunden", { von: tag, bis: tag, gattung: p.gattungen });

  let gemessen = $state(0);
  const B = $derived(gemessen || 560);
  const H = 340, L = 76, O = 36, U = 44, R = 9;

  // Zehnerstufen der Fahrten, die alle Punkte fassen
  const stufen = $derived.by(() => {
    const lg = liste.map((v) => Math.log10(v.fahrten));
    return { von: Math.floor(Math.min(...lg)), bis: Math.ceil(Math.max(...lg)) };
  });
  // Prozentachse: von einer Zehnerstelle unter dem kleinsten Wert bis 100
  const achse = $derived({ von: Math.max(0, Math.floor((Math.min(...liste.map((v) => v.anteil)) - 2) / 10) * 10), bis: 100 });
  const x = (p) => L + 12 + ((p - achse.von) / (achse.bis - achse.von)) * (B - L - 12 - R - 4);
  const y = (n) => O + ((stufen.bis - Math.log10(n)) / Math.max(1, stufen.bis - stufen.von)) * (H - U - O);

  const WORT = { 0: "1", 1: "10", 2: "100", 3: "1.000", 4: "10.000", 5: "100.000", 6: "1 Million", 7: "10 Millionen" };
  const zeilen = $derived(Array.from({ length: stufen.bis - stufen.von + 1 }, (_, i) => stufen.von + i));
  const marken = $derived.by(() => {
    const schritt = achse.bis - achse.von > 30 && B < 420 ? 20 : 10;
    const m = [];
    for (let p = achse.bis; p >= achse.von; p -= schritt) m.unshift(p);
    return m;
  });

  const lage = $derived(beschrifte(
    liste.map((v) => ({ ...v, cx: x(v.anteil), cy: y(v.fahrten), r: R })),
    { links: L, rechts: B, oben: 0, unten: H - U + 4 },
  ));
</script>

<svg use:messe={(b) => (gemessen = b)} class="bild" viewBox="0 0 {B} {H}" width="100%" role="img" aria-label="Verkehrsmittel nach Zahl der Fahrten und Anteil pünktlicher Halte">
  {#each zeilen as z}
    <path class="gitter" d="M{L} {y(10 ** z)}H{B}" />
    <text class="leise" x="0" y={y(10 ** z) + 4.5}>{WORT[z] ?? zahl(10 ** z)}</text>
  {/each}
  <text class="leise" x="0" y="13">Fahrten</text>
  {#each marken as m}<text class="leise" x={x(m)} y={H - 24} text-anchor="middle">{prozent(m)}</text>{/each}
  <text class="leise" x={L + (B - L) / 2} y={H - 4} text-anchor="middle">pünktlich</text>
  {#each lage as p (p.name)}
    <a href={ziel(p)} aria-label="{p.name}: {zahl(p.fahrten)} Fahrten, {prozent(p.anteil, 1)} pünktlich, in Erkunden zeigen">
      <title>{p.name}: {zahl(p.fahrten)} Fahrten, {prozent(p.anteil, 1)} pünktlich</title>
      <circle class={stufe(p.anteil)} cx={p.cx} cy={p.cy} r={R} />
    </a>
  {/each}
  {#each lage as p (p.name)}
    {#if p.tx != null}<a href={ziel(p)} tabindex="-1" aria-hidden="true"><text class="name" x={p.tx} y={p.ty} text-anchor={p.anker}>{p.name}</text></a>{/if}
  {/each}
</svg>

<style>
  .bild { display: block; width: 100%; height: auto; overflow: visible; font-family: inherit; }
  text { font-size: 13px; fill: var(--tinte); }
  text.leise { fill: var(--tinte-2); }
  text.name { font-weight: 600; paint-order: stroke; stroke: var(--grund); stroke-width: 3px; stroke-linejoin: round; }
  .gitter { stroke: var(--linie); stroke-width: 1; }
  circle { stroke: var(--grund); stroke-width: 1.5; }
  a { cursor: pointer; }
  a:hover circle { stroke: var(--tinte); }
  a:hover text.name { text-decoration: underline; }
  a:focus-visible { outline: 2px solid var(--fokus); }
  circle.gut { fill: var(--f-gut); }
  circle.zaeh { fill: var(--f-zaeh); }
  circle.schlecht { fill: var(--f-schlecht); }
</style>
