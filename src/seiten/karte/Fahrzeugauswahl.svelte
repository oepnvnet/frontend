<script lang="ts">
  import Fahrzeugliste from "./Fahrzeugliste.svelte";
  import Tafelrahmen from "./Tafelrahmen.svelte";
  import type { HTMLAttributes } from "svelte/elements";
  import type { Kartenfahrzeug } from "../../lib/antworten.ts";

  interface Props extends HTMLAttributes<HTMLElement> {
    fahrzeuge: Kartenfahrzeug[];
    onwahl: (fahrzeug: Kartenfahrzeug) => void;
    onschliessen: () => void;
  }

  /**
   * Mehrere Fahrzeuge auf einem Punkt der Karte, etwa Züge im selben Bahnhof: eine Zeile je Fahrzeug, ein Tipp wählt es.
   * Steht an derselben Stelle wie die Tafel des gewählten Fahrzeugs.
   */
  let { fahrzeuge, onwahl, onschliessen, ...rest }: Props = $props();
</script>

<Tafelrahmen name="Fahrzeuge an dieser Stelle" {onschliessen} {...rest}>
  {#snippet titel()}{fahrzeuge.length} Fahrzeuge an dieser Stelle{/snippet}
  <Fahrzeugliste {fahrzeuge} {onwahl} />
</Tafelrahmen>
