<script>
  import { Tagesverlauf } from "@oepnvnet/style";

  /**
   * Der Tagesverlauf des Orts, dessen Säulen drei Stunden für die Tafel wählen.
   * werte: 24 Stunden aus stunden() in kopf.js. gewaehlt: die Stelle der ersten der drei. onwahl(stelle).
   * Stunden ohne Halte mit Echtzeit gibt er als leer weiter. ab: die Stunde der ersten Säule.
   */
  let { werte, gewaehlt, onwahl } = $props();

  const saeulen = $derived(werte.map((w) => (w.leer ? null : { anteil: w.anteil, last: w.last })));
</script>

<div class="stundenwahl">
  <!-- ab: Tagesverlauf beschriftet bisher immer ab 0 Uhr (style needs in oepnvnet/agents) -->
  <Tagesverlauf werte={saeulen} wahlbar {gewaehlt} {onwahl} ab={werte[0]?.stunde ?? 0} />
</div>
