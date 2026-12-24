<script lang="ts">
  import Auswerten from "../lib/Auswerten.svelte";
  import Laden from "../lib/Laden.svelte";
  import { holeEinmal } from "../lib/daten.ts";
  import Inhalt from "./abfrage/Inhalt.svelte";

  /**
   * Abfrage: eine Kennzahl, aufgeteilt nach bis zu drei Dimensionen, für Zeitraum und Bedingungen der Auswahl.
   * Die Frage steht ganz in der Adresse; die Antwort kommt, sobald sie sich ändert. Vorlagen setzen eine Frage.
   */
  const verzeichnis = () => holeEinmal("/erkunden/verzeichnis");

  $effect(() => { document.title = "Eigene Frage | oepnv.net"; });
</script>

<Auswerten />

<Laden frage={verzeichnis} zeilen={4}>
  {#snippet children(vz)}<Inhalt {vz} />{/snippet}
</Laden>
