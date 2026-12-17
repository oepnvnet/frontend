<script>
  import { Tagesverlauf } from "@oepnvnet/style";

  /**
   * Der Tagesverlauf des Orts, dessen Säulen drei Stunden für die Tafel wählen.
   * werte: 24 Stunden aus stunden() in kopf.js. gewaehlt: die erste der drei Stunden. onwahl(stunde).
   * Tagesverlauf kennt keine Stunden ohne Daten; deren Säulen blendet dieser Baustein aus und sagt es im Namen.
   */
  let { werte, gewaehlt, onwahl } = $props();

  const saeulen = $derived(werte.map(({ anteil, last }) => ({ anteil, last })));

  function leereStunden(knoten, liste) {
    const setze = (leer) => {
      knoten.querySelectorAll(".saeulen > *").forEach((s, h) => {
        if (leer[h]) {
          s.dataset.leer = "";
          s.setAttribute("aria-label", `${h} Uhr: keine Halte mit Echtzeit`);
          s.setAttribute("title", `${h} Uhr: keine Halte mit Echtzeit`);
        } else delete s.dataset.leer;
      });
    };
    setze(liste);
    return { update: setze };
  }
</script>

<div class="stundenwahl" use:leereStunden={werte.map((w) => w.leer)}>
  <Tagesverlauf werte={saeulen} wahlbar {gewaehlt} {onwahl} />
</div>

<style>
  .stundenwahl :global([data-leer] .saeule) { visibility: hidden; }
</style>
