<script>
  import { Wahl } from "@oepnvnet/style";
  import { geh, pfad, weg } from "./weg.svelte.js";

  /**
   * Wechselt zwischen den Ansichten für Fachleute: Erkunden, Abfrage, Lage. Erkunden und Abfrage teilen ihre Auswahl;
   * nach Lage und zurück geht der Tag mit.
   */
  const ANSICHTEN = [{ wert: "erkunden", name: "Erkunden" }, { wert: "abfrage", name: "Abfrage" }, { wert: "lage", name: "Lage" }];

  function wechsle(ziel) {
    const f = weg.frage;
    if (ziel === "lage") return geh(pfad("lage", { tag: f.von && f.von === f.bis ? f.von : "" }));
    if (weg.seite === "lage") return geh(pfad(ziel, { von: f.tag, bis: f.tag }));
    const { je, ...rest } = f;
    geh(pfad(ziel, ziel === "abfrage" ? f : rest));
  }
</script>

<div class="ansichten"><Wahl optionen={ANSICHTEN} wert={weg.seite} name="Ansicht" onwahl={wechsle} /></div>

<style>
  .ansichten { margin-bottom: var(--a-5); }
</style>
