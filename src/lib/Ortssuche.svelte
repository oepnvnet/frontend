<script>
  import { Suche } from "@oepnvnet/style";
  import { hole } from "./daten.js";
  import { tag, zahl } from "./zeit.js";

  /**
   * Sucht einen Ort beim Server und schlägt bis zu acht vor. onwahl(name) kommt mit dem gewählten Ort.
   * wert: der Text im Feld, bindbar. platzhalter und name wie bei Suche.
   */
  let { wert = $bindable(""), platzhalter = "Ort suchen", name = "Ort suchen", onwahl, ...rest } = $props();

  let gruppen = $state([]);
  let uhr;
  let lauf = 0;

  function suche(text) {
    clearTimeout(uhr);
    const meiner = ++lauf;
    if (text.trim().length < 2) { gruppen = []; return; }
    uhr = setTimeout(async () => {
      try {
        const gestern = tag(-1);
        const d = await hole("/editor/werte", { dimension: "bahnhof", suche: text.trim(), frage: { von: gestern, bis: gestern } });
        if (meiner !== lauf) return;
        const eintraege = (d.werte ?? []).slice(0, 8).map((w) => ({
          wert: w.wert, name: w.wert,
          zusatz: w.zusatz ? w.zusatz.split(" · ")[0] : w.halte ? zahl(w.halte) + " Halte" : "",
        }));
        gruppen = eintraege.length ? [{ name: "Orte", eintraege }] : [];
      } catch {
        if (meiner === lauf) gruppen = []; // die Suche bleibt still; der nächste Buchstabe versucht es erneut
      }
    }, 200);
  }
</script>

<Suche bind:wert {platzhalter} {name} {gruppen} onsuche={suche} onwahl={(e) => onwahl?.(e.wert)} {...rest} />
