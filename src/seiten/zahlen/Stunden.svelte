<script lang="ts">
  import { prozent } from "@oepnvnet/style";
  import { messe } from "./messe.ts";
  import { beschrifteLinien, LINIEN, linienZiel, type Wochenlinie } from "./stunden.ts";

  interface Props {
    liste: Wochenlinie[];
    von?: string;
    bis?: string;
  }

  /**
   * Der Anteil pünktlicher Halte über die Stunden des Tages, eine Linie je Teil der Woche, jede mit ihrem Namen daran.
   * liste: aus linien() in stunden.ts: Montag bis Donnerstag, Freitag, Wochenende, so weit es genug Tage gibt.
   */
  let { liste, von = "", bis = "" }: Props = $props();

  let gemessen = $state(0);
  const B = $derived(gemessen || 900);
  const H = 264, L = 44, O = 10, U = 44, R = 8;

  const alle = $derived(liste.flatMap((l) => l.werte.map((w) => w.anteil)));
  // Gleiche Prozentskala wie auf dem Rest der Seite: 60 bis 100 % (oder tiefer, falls eine Stunde darunter liegt)
  const achse = $derived.by(() => {
    const von = Math.min(60, Math.max(0, Math.floor((Math.min(...alle) - 2) / 10) * 10));
    const schritt = 100 - von > 40 ? 20 : 10;
    return { von, bis: 100, schritt };
  });
  const marken = $derived.by(() => {
    const m: number[] = [];
    for (let p = achse.von; p <= achse.bis; p += achse.schritt) m.push(p);
    return m;
  });
  const x = (h: number) => L + 8 + (h / 23) * (B - L - 8 - R);
  const y = (p: number) => O + ((achse.bis - p) / (achse.bis - achse.von)) * (H - U - O);
  const STUNDEN = $derived(B < 520 ? [0, 6, 12, 18] : [0, 3, 6, 9, 12, 15, 18, 21]);

  // Linien, die über eine fehlende Stunde reichen, setzen dort neu an
  const pfad = (werte: Wochenlinie["werte"]) => werte.map((w, i) => `${i && werte[i - 1].stunde === w.stunde - 1 ? "L" : "M"}${x(w.stunde).toFixed(1)} ${y(w.anteil).toFixed(1)}`).join("");
  const KLASSEN = ["werktag", "freitag", "wochenende"];
  const klasse = (name: string) => KLASSEN[LINIEN.findIndex((l) => l.name === name)];
  const namen = $derived(beschrifteLinien(liste, x, y, { links: L, rechts: B, oben: 0, unten: H - U }));
</script>

<svg use:messe={(b) => (gemessen = b)} class="bild" viewBox="0 0 {B} {H}" width="100%" role="img" aria-label="Anteil pünktlicher Halte je Stunde: {liste.map((l) => l.name).join(', ')}">
  {#each marken as m}
    <path class="gitter" class:hundert={m === 100} d="M{L} {y(m)}H{B}" />
    <text class="leise" x="0" y={y(m) + 4.5}>{prozent(m)}</text>
  {/each}
  {#each STUNDEN as h}<text class="leise" x={x(h)} y={H - 22} text-anchor="middle">{h} Uhr</text>{/each}
  {#if achse.von > 0}<text class="klein" x={L} y={H - 4}>Ausschnitt ab {prozent(achse.von)}</text>{/if}
  {#each liste as l (l.name)}
    <path class="linie {klasse(l.name)}" d={pfad(l.werte)}><title>{l.name}</title></path>
  {/each}
  {#each namen as n}
    {#if n}<a href={linienZiel(n.name, von, bis)} aria-label="{n.name} in Erkunden zeigen"><text class="name" x={n.tx} y={n.ty} text-anchor="middle">{n.name}</text></a>{/if}
  {/each}
</svg>

<style>
  .bild { display: block; width: 100%; height: auto; overflow: visible; font-family: inherit; }
  text { font-size: 13px; fill: var(--tinte); }
  text.leise { fill: var(--tinte-2); }
  text.klein { font-size: 12px; fill: var(--tinte-3); }
  text.name { font-weight: 600; paint-order: stroke; stroke: var(--grund); stroke-width: 3px; stroke-linejoin: round; }
  .gitter { stroke: var(--linie); stroke-width: 1; }
  .gitter.hundert { stroke: var(--linie-2); stroke-dasharray: 4 4; }
  a:hover text.name { text-decoration: underline; }
  a:focus-visible { outline: 2px solid var(--fokus); }
  /* Drei Linien ohne Schmuckfarbe: durchgehend, gestrichelt, gepunktet */
  .linie { fill: none; stroke-width: 2.5; stroke-linecap: round; stroke-linejoin: round; }
  .werktag { stroke: var(--tinte); }
  .freitag { stroke: var(--tinte-2); stroke-dasharray: 8 5; }
  .wochenende { stroke: var(--tinte-3); stroke-dasharray: 2 5; }
</style>
