<script>
  import { prozent } from "@oepnvnet/style";

  /**
   * Je Vorlauf ein Balken über alle geprüften Halte: auf 1 Minute genau, 1 bis 3 Minuten daneben, mehr. Die Namen
   * stehen über den Balken, der erste am Anfang, der zweite am Ende; die Anteile in den Stücken.
   * reihen: aus reihen() in prognosen.js.
   */
  let { reihen } = $props();

  // Sehr schmale Stücke tragen keine Zahl, sie stünde über den Rand hinaus
  const zeigt = (anteil) => anteil >= 9;
</script>

<div class="prognosen">
  <div class="namen" aria-hidden="true">
    <span><i class="genau"></i>auf 1 Minute genau</span>
    <span class="ende"><i class="fast"></i>1 bis 3 Minuten daneben</span>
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
  /* Die Namen stehen über der Balkenspalte, der zweite am rechten Ende; ist es zu eng, rückt er in die nächste Zeile */
  .namen { grid-column: 2; display: flex; flex-wrap: wrap; justify-content: space-between; gap: var(--a-1) var(--a-4);
    font-size: var(--t-klein); line-height: 16px; color: var(--tinte-2); }
  .namen span { display: inline-flex; align-items: center; gap: var(--a-1); white-space: nowrap; }
  .namen .ende { margin-left: auto; }
  .namen i { width: 8px; height: 8px; border-radius: 50%; }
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
