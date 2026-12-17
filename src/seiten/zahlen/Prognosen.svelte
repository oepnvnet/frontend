<script>
  import { prozent } from "@oepnvnet/style";

  /**
   * Je Vorlauf ein Balken über alle geprüften Halte: auf 1 Minute genau, 1 bis 3 Minuten daneben, mehr. Die Namen
   * stehen über dem ersten Balken, die Anteile in den Stücken. reihen: aus reihen() in prognosen.js.
   */
  let { reihen } = $props();

  const erste = $derived(reihen[0]);
  // Sehr schmale Stücke tragen keine Zahl, sie stünde über den Rand hinaus
  const zeigt = (anteil) => anteil >= 9;
</script>

<div class="prognosen">
  <div class="namen" aria-hidden="true">
    <span style:flex-basis="{erste.genau1}%">auf 1 Minute genau</span>
    <span>1 bis 3 Minuten daneben</span>
  </div>
  {#each reihen as r (r.vor)}
    {@const wort = `${r.vor} Minuten vorher: ${prozent(r.genau1)} auf 1 Minute genau, ${prozent(r.bis3)} 1 bis 3 Minuten daneben, ${prozent(r.mehr)} mehr`}
    <div class="zeile">
      <span class="vor">{r.vor} Min. vorher</span>
      <div class="balken" role="img" aria-label={wort} title={wort}>
        <i class="genau" style:flex-grow={r.genau1}>{zeigt(r.genau1) ? prozent(r.genau1) : ""}</i>
        <i class="fast" style:flex-grow={r.bis3}>{zeigt(r.bis3) ? prozent(r.bis3) : ""}</i>
        <i class="mehr" style:flex-grow={r.mehr}>{zeigt(r.mehr) ? prozent(r.mehr) : ""}</i>
      </div>
    </div>
  {/each}
</div>

<style>
  /* Raster: links der Vorlauf, rechts der Balken; die Namen stehen über der Balkenspalte */
  .prognosen { display: grid; grid-template-columns: max-content minmax(0, 1fr); column-gap: var(--a-4); row-gap: var(--a-2); align-items: center; }
  .namen { grid-column: 2; display: flex; font-size: var(--t-klein); line-height: 16px; color: var(--tinte-2); }
  .namen span { flex: 0 0 auto; min-width: max-content; padding-right: var(--a-2); }
  .zeile { display: contents; }
  .vor { font-size: var(--t-klein); color: var(--tinte-2); white-space: nowrap; font-variant-numeric: tabular-nums; }
  .balken { display: flex; gap: 2px; height: 32px; border-radius: var(--r-saeule); overflow: hidden; }
  /* Ohne Innenabstand, damit die Breiten genau den Anteilen folgen; die Zahl rückt per Einzug ein */
  .balken i { flex: 0 0 0; min-width: 2px; line-height: 32px; text-indent: var(--a-2); overflow: hidden; white-space: nowrap;
    font-style: normal; font-size: var(--t-klein); font-weight: 600; font-variant-numeric: tabular-nums; }
  .genau { background: var(--tinte); color: var(--grund); }
  .fast { background: var(--gelb); color: var(--auf-gelb); }
  .mehr { background: var(--flaeche); color: var(--tinte-2); }
</style>
