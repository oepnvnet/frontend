<script>
  import { prozent, stufe } from "@oepnvnet/style";
  import { messe } from "./messe.js";

  /**
   * Je Wochentag eine Spalte: jeder Tag ein Punkt, von links nach rechts in zeitlicher Folge, der Strich ist das Mittel.
   * Unter der Spalte Wochentag und Mittel. spalten: aus wochentage() in wochentage.js. beste: Index der besten Spalte.
   */
  let { spalten, beste = -1 } = $props();

  let gemessen = $state(0);
  const B = $derived(gemessen || 560);
  const H = 260, L = 44, O = 8, U = 46;

  const alle = $derived(spalten.flatMap((s) => s.tage.map((t) => t.anteil)));
  // Achse von Gitterlinie zu Gitterlinie, alle 5 Prozent, mit etwas Luft um die Punkte
  const achse = $derived({ von: Math.floor((Math.min(...alle) - 1) / 5) * 5, bis: Math.min(100, Math.ceil((Math.max(...alle) + 1) / 5) * 5) });
  const marken = $derived.by(() => {
    const m = [];
    for (let p = achse.von; p <= achse.bis; p += 5) m.push(p);
    return m;
  });
  const y = (p) => O + ((achse.bis - p) / (achse.bis - achse.von)) * (H - U - O);
  const spalte = $derived((B - L) / 7);
  const mitte = (i) => L + spalte * (i + 0.5);
  // Die Tage einer Spalte nebeneinander auf 60 Prozent ihrer Breite
  const xTag = (i, k, n) => mitte(i) + (n > 1 ? (k / (n - 1) - 0.5) * spalte * 0.6 : 0);
  const titel = (t) => new Date(t.tag + "T12:00:00Z").toLocaleDateString("de-DE", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }) + ": " + prozent(t.anteil, 1) + " pünktlich";
</script>

<svg use:messe={(b) => (gemessen = b)} class="bild" viewBox="0 0 {B} {H}" width="100%" role="img" aria-label="Pünktlichkeit jedes Tages, nach Wochentag geordnet">
  {#each marken as m}
    <path class="gitter" d="M{L} {y(m)}H{B}" />
    <text class="leise" x="0" y={y(m) + 4.5}>{prozent(m)}</text>
  {/each}
  {#each spalten as s, i}
    {#each s.tage as t, k}
      <circle class={stufe(t.anteil)} cx={xTag(i, k, s.tage.length)} cy={y(t.anteil)} r="4"><title>{titel(t)}</title></circle>
    {/each}
    <path class="mittel" d="M{mitte(i) - spalte * 0.36} {y(s.mittel)}H{mitte(i) + spalte * 0.36}" />
    <text class="tag" class:fett={i === beste} x={mitte(i)} y={H - 26} text-anchor="middle">{s.kurz}</text>
    <text class="leise" x={mitte(i)} y={H - 6} text-anchor="middle">{prozent(s.mittel)}</text>
  {/each}
</svg>

<style>
  .bild { display: block; width: 100%; height: auto; overflow: visible; font-family: inherit; }
  text { font-size: 13px; fill: var(--tinte); }
  text.leise { fill: var(--tinte-2); }
  text.fett { font-weight: 600; }
  .gitter { stroke: var(--linie); stroke-width: 1; }
  .mittel { stroke: var(--tinte); stroke-width: 3; stroke-linecap: round; }
  circle { stroke: var(--grund); stroke-width: 1; }
  circle.gut { fill: var(--f-gut); }
  circle.zaeh { fill: var(--f-zaeh); }
  circle.schlecht { fill: var(--f-schlecht); }
</style>
