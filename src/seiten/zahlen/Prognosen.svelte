<script lang="ts">
  import { prozent } from "@oepnvnet/style";
  import { messe } from "./messe.ts";
  import type { Prognosereihe } from "./prognosen.ts";

  interface Props {
    reihen: Prognosereihe[];
  }

  /**
   * Je Vorlauf ein Balken von 0 bis 100 % über alle geprüften Halte: auf 1 Minute genau (grün), 1 bis 3 Minuten
   * daneben (gelb), mehr als 3 Minuten (rot). Alle drei Farben stehen in einer kurzen Zeile darüber; Zahlen stehen nur
   * in Stücken, die breit genug dafür sind. reihen: aus reihen() in prognosen.ts.
   */
  let { reihen }: Props = $props();

  let balkenBreite = $state(0);
  // Eine Prozentzahl („12 %“) braucht rund 42 Pixel Breite; engere Stücke bleiben ohne Text, damit nichts abgeschnitten wird
  const zeigt = (anteil: number) => (balkenBreite ? (anteil / 100) * balkenBreite >= 42 : anteil >= 12);
</script>

<div class="prognosen">
  <div class="namen" aria-hidden="true">
    <span><i class="genau"></i>auf 1 Minute genau</span>
    <span><i class="fast"></i>1 bis 3 Minuten daneben</span>
    <span><i class="mehr"></i>mehr als 3 Minuten</span>
  </div>
  {#each reihen as r (r.vor)}
    {@const wort = `${r.vor} Minuten vorher: ${prozent(r.genau1)} auf 1 Minute genau, ${prozent(r.bis3)} 1 bis 3 Minuten daneben, ${prozent(r.mehr)} mehr`}
    <div class="zeile">
      <span class="vor">{r.vor} Min. vorher</span>
      <div class="balken" use:messe={(b) => (balkenBreite = b)} role="img" aria-label={wort} title={wort}>
        <i class="genau" style:flex-grow={r.genau1}>{zeigt(r.genau1) ? prozent(r.genau1) : ""}</i>
        <i class="fast" style:flex-grow={r.bis3}>{zeigt(r.bis3) ? prozent(r.bis3) : ""}</i>
        <i class="mehr" style:flex-grow={r.mehr}>{zeigt(r.mehr) ? prozent(r.mehr) : ""}</i>
      </div>
    </div>
  {/each}
  <div class="achse" aria-hidden="true"><span>{prozent(0)}</span><span>{prozent(100)}</span></div>
</div>

<style>
  /* Raster: links der Vorlauf, rechts der Balken; Namen und Achse stehen bündig zur Balkenspalte */
  .prognosen { display: grid; grid-template-columns: max-content minmax(0, 1fr); column-gap: var(--a-4); row-gap: var(--a-2); align-items: center; font-variant-numeric: tabular-nums; }
  .namen { grid-column: 2; display: flex; flex-wrap: wrap; gap: var(--a-1) var(--a-4);
    font-size: 12px; line-height: 16px; color: var(--tinte-2); }
  .namen span { display: inline-flex; align-items: center; gap: 6px; white-space: nowrap; }
  .namen i { width: 8px; height: 8px; border-radius: 50%; }
  .zeile { display: contents; }
  .vor { font-size: var(--t-klein); color: var(--tinte-2); white-space: nowrap; }
  .balken { display: flex; gap: 2px; height: 32px; border-radius: var(--r-saeule); overflow: hidden; }
  .balken i { flex: 0 0 0; min-width: 2px; line-height: 32px; text-align: center; overflow: hidden; white-space: nowrap;
    font-style: normal; font-size: var(--t-klein); font-weight: 600; }
  /* Farben wie überall: grün genau, gelb etwas daneben, rot deutlich daneben; hoher Kontrast in hell und dunkel */
  .genau { background: var(--f-gut); color: var(--auf-gelb); }
  .fast { background: var(--f-zaeh); color: var(--auf-gelb); }
  .mehr { background: var(--f-schlecht); color: var(--grund); }
  .achse { grid-column: 2; display: flex; justify-content: space-between; font-size: 12px; line-height: 16px; color: var(--tinte-3); }

  @media (max-width: 480px) {
    .prognosen { grid-template-columns: minmax(0, 1fr); row-gap: var(--a-1); }
    .namen, .achse { grid-column: 1; }
    .namen { margin-bottom: var(--a-1); }
    .vor { margin-top: var(--a-2); }
  }
</style>
