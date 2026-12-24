<script lang="ts">
  import { Reiter } from "@oepnvnet/style";
  import { pfad, weg, type Frage } from "./weg.svelte.ts";

  /**
   * Die Seiten für Fachleute als Reiter, wie die Seiten im Kopf: Erkunden, Abfrage, Lage. Erkunden und Abfrage teilen
   * ihre Auswahl; nach Lage und zurück geht der Tag mit.
   */
  const ziele = $derived.by(() => {
    const f = weg.frage;
    const auswahl: Frage = weg.seite === "lage" ? { von: f.tag, bis: f.tag } : f;
    const { je, ...ohneJe } = auswahl;
    return [
      { wert: "erkunden", name: "Erkunden", href: pfad("erkunden", ohneJe) },
      { wert: "abfrage", name: "Eigene Frage", href: pfad("abfrage", auswahl) },
      { wert: "lage", name: "Lage", href: pfad("lage", { tag: weg.seite === "lage" ? f.tag : f.von && f.von === f.bis ? f.von : "" }) },
    ];
  });
</script>

<div class="ansichten"><Reiter seiten={ziele} wert={weg.seite} name="Auswerten" /></div>

<style>
  .ansichten { margin-bottom: var(--a-4); }
</style>
