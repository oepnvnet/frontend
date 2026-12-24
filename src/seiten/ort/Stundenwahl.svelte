<script lang="ts">
  import { Tagesverlauf } from "@oepnvnet/style";
  import type { Stunde } from "./kopf.ts";

  interface Props {
    werte: Stunde[];
    gewaehlt: number;
    onwahl: (stelle: number) => void;
  }

  /**
   * Der Tagesverlauf des Orts, dessen Säulen drei Stunden für die Tafel wählen.
   * werte: 24 Stunden aus stunden() in kopf.ts. gewaehlt: die Stelle der ersten der drei. onwahl(stelle).
   * Stunden ohne Halte mit Echtzeit gibt er als leer weiter. ab: die Stunde der ersten Säule.
   */
  let { werte, gewaehlt, onwahl }: Props = $props();

  const saeulen = $derived(werte.map((w) => (w.leer ? null : { anteil: w.anteil, last: w.last })));
</script>

<div class="stundenwahl">
  <h2>Wähl eine Stunde für die Tafel</h2>
  <Tagesverlauf werte={saeulen} wahlbar {gewaehlt} {onwahl} ab={werte[0]?.stunde ?? 0} />
</div>

<style>
  .stundenwahl { display: grid; gap: var(--a-3); }
  h2 { font-size: var(--t-abschnitt); line-height: 1.3; letter-spacing: -.01em; }
</style>
