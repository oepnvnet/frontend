<script>
  import { prozent, stufe } from "@oepnvnet/style";
  import { messe } from "./messe.js";

  /**
   * Je Stufe der Wetterwarnung eine Zeile mit einem Punkt beim Anteil pünktlicher Halte. Die senkrechte Linie
   * markiert den Wert ohne Warnung. reihen, basis: aus wetter() in wetter.js.
   */
  import { pfad } from "../../lib/weg.svelte.js";

  /* von, bis: der Zeitraum der Zahlen; ein Klick auf eine Stufe zeigt sie in Erkunden für diesen Zeitraum */
  let { reihen, basis, von = "", bis = "" } = $props();

  let gemessen = $state(0);
  const B = $derived(gemessen || 560);
  const Z = 40, O = 4, U = 28, R = 8;
  const H = $derived(O + reihen.length * Z + U);
  // Platz für den längsten Namen, auf schmalen Schirmen weniger
  const L = $derived(B < 440 ? 150 : 180);

  const achse = $derived.by(() => {
    const w = reihen.map((r) => r.anteil);
    return { von: Math.floor((Math.min(...w) - 2) / 5) * 5, bis: Math.min(100, Math.ceil((Math.max(...w) + 2) / 5) * 5) };
  });
  const marken = $derived.by(() => {
    const m = [];
    for (let p = achse.von; p <= achse.bis; p += 5) m.push(p);
    return m;
  });
  const x = (p) => L + 8 + ((p - achse.von) / (achse.bis - achse.von)) * (B - L - 8 - 56);
  const y = (i) => O + Z * (i + 0.5);
</script>

<svg use:messe={(b) => (gemessen = b)} class="bild" viewBox="0 0 {B} {H}" width="100%" role="img" aria-label="Anteil pünktlicher Halte je Stufe der Wetterwarnung">
  {#each marken as m}
    <path class="gitter" d="M{x(m)} {O}V{H - U}" />
    <text class="leise" x={x(m)} y={H - 6} text-anchor="middle">{prozent(m)}</text>
  {/each}
  <path class="basis" d="M{x(basis)} {O}V{H - U}" />
  {#each reihen as r, i}
    <a class="stufe" href={pfad("erkunden", { von, bis, wetter: r.filter })} aria-label="{r.name}: {prozent(r.anteil, 1)} pünktlich, in Erkunden zeigen">
      <rect class="flaeche" x="0" y={y(i) - 16} width={B} height="32" />
      <text class:fett={r.basis} x="0" y={y(i) + 4.5}>{r.name}</text>
      <circle class={stufe(r.anteil)} cx={x(r.anteil)} cy={y(i)} r={R}><title>{r.name}: {prozent(r.anteil, 1)} pünktlich</title></circle>
    </a>
    <!-- Werte unter der Linie ohne Warnung stehen links vom Punkt, damit sie die Linie nicht kreuzen -->
    {@const links = r.anteil < basis}
    <text class="wert" x={links ? x(r.anteil) - R - 6 : x(r.anteil) + R + 6} y={y(i) + 4.5} text-anchor={links ? "end" : "start"}>{prozent(r.anteil, 1)}</text>
  {/each}
</svg>

<style>
  .bild { display: block; width: 100%; height: auto; overflow: visible; font-family: inherit; }
  text { font-size: 13px; fill: var(--tinte); }
  text.leise { fill: var(--tinte-2); }
  text.fett, text.wert { font-weight: 600; }
  text.wert { paint-order: stroke; stroke: var(--grund); stroke-width: 3px; stroke-linejoin: round; }
  .gitter { stroke: var(--linie); stroke-width: 1; }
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
