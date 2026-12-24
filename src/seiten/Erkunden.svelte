<script lang="ts">
  import Auswerten from "../lib/Auswerten.svelte";
  import Laden from "../lib/Laden.svelte";
  import { holeEinmal } from "../lib/daten.ts";
  import Inhalt from "./erkunden/Inhalt.svelte";

  /**
   * Erkunden: eine Kennzahl für einen frei gewählten Ausschnitt aus Zeitraum und Bedingungen. Zuerst die Antwort, darunter
   * die Auswahl in einer Zeile, dann Verlauf, Gleiswechsel und Karte. Ein Klick auf einen Bahnhof nimmt ihn als Bedingung.
   */
  const verzeichnis = () => holeEinmal("/erkunden/verzeichnis");

  $effect(() => { document.title = "Pünktlichkeit erkunden | oepnv.net"; });
</script>

<Auswerten />

<Laden frage={verzeichnis} zeilen={4}>
  {#snippet children(vz)}<Inhalt {vz} />{/snippet}
</Laden>
