<script>
  import { prozent } from "@oepnvnet/style";
  import { messe } from "./messe.js";
  import { beschrifteLinien, linienZiel } from "./stunden.js";

  /**
   * Der Anteil pünktlicher Halte über die Stunden des Tages, eine Linie je Teil der Woche, jede mit ihrem Namen daran.
   * liste: aus linien() in stunden.js, in der Reihenfolge Montag bis Donnerstag, Freitag, Wochenende.
   */
  let { liste, von = "", bis = "" } = $props();

  let gemessen = $state(0);
  const B = $derived(gemessen || 900);
  const H = 260, L = 44, O = 8, U = 24, R = 8;

  const alle = $derived(liste.flatMap((l) => l.werte.map((w) => w.anteil)));
  // Achse von Gitterlinie zu Gitterlinie, alle 5 oder bei großer Spanne alle 10 Prozent
  const achse = $derived.by(() => {
    const min = Math.min(...alle), max = Math.max(...alle);
    const schritt = max - min > 15 ? 10 : 5;
    return { von: Math.floor((min - 1) / schritt) * schritt, bis: Math.min(100, Math.ceil((max + 1) / schritt) * schritt), schritt };
  });
  const marken = $derived.by(() => {
    const m = [];
    for (let p = achse.von; p <= achse.bis; p += achse.schritt) m.push(p);
    return m;
  });
  const x = (h) => L + 8 + (h / 23) * (B - L - 8 - R);
  const y = (p) => O + ((achse.bis - p) / (achse.bis - achse.von)) * (H - U - O);
  const STUNDEN = $derived(B < 520 ? [0, 6, 12, 18] : [0, 3, 6, 9, 12, 15, 18, 21]);

  // Linien, die über eine fehlende Stunde reichen, setzen dort neu an
  const pfad = (werte) => werte.map((w, i) => `${i && werte[i - 1].stunde === w.stunde - 1 ? "L" : "M"}${x(w.stunde).toFixed(1)} ${y(w.anteil).toFixed(1)}`).join("");
  const KLASSE = ["werktag", "freitag", "wochenende"];
  const namen = $derived(beschrifteLinien(liste, x, y, { links: L, rechts: B, oben: 0, unten: H - U }));
</script>

<svg use:messe={(b) => (gemessen = b)} class="bild" viewBox="0 0 {B} {H}" width="100%" role="img" aria-label="Anteil pünktlicher Halte je Stunde: {liste.map((l) => l.name).join(', ')}">
  {#each marken as m}
    <path class="gitter" d="M{L} {y(m)}H{B}" />
    <text class="leise" x="0" y={y(m) + 4.5}>{prozent(m)}</text>
  {/each}
  {#each STUNDEN as h}<text class="leise" x={x(h)} y={H - 4} text-anchor="middle">{h} Uhr</text>{/each}
  {#each liste as l, i}
    <path class="linie {KLASSE[i]}" d={pfad(l.werte)}><title>{l.name}</title></path>
  {/each}
  {#each namen as n}
    {#if n}<a href={linienZiel(n.name, von, bis)} aria-label="{n.name} in Erkunden zeigen"><text class="name" x={n.tx} y={n.ty} text-anchor="middle">{n.name}</text></a>{/if}
  {/each}
</svg>

<style>
  .bild { display: block; width: 100%; height: auto; overflow: visible; font-family: inherit; }
  text { font-size: 13px; fill: var(--tinte); }
  text.leise { fill: var(--tinte-2); }
  text.name { font-weight: 600; paint-order: stroke; stroke: var(--grund); stroke-width: 3px; stroke-linejoin: round; }
  .gitter { stroke: var(--linie); stroke-width: 1; }
  a:hover text.name { text-decoration: underline; }
  a:focus-visible { outline: 2px solid var(--fokus); }
  .linie { fill: none; stroke-width: 3; stroke-linecap: round; stroke-linejoin: round; }
  .werktag { stroke: var(--tinte); }
  .freitag { stroke: var(--gelb-2); }
  .wochenende { stroke: var(--tinte-3); stroke-dasharray: 2 6; }
</style>
