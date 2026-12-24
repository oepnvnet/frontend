<script lang="ts">
  import { Kopf } from "@oepnvnet/style";
  import { holeEinmal } from "./daten.ts";
  import { ARTEN, ziel } from "./kopfsuche.ts";
  import { baueSuche } from "./suchlauf.ts";
  import Teilen from "./Teilen.svelte";
  import { geh, weg } from "./weg.svelte.ts";
  import { tag } from "./zeit.ts";
  import type { Suchgruppe } from "@oepnvnet/style";

  /**
   * Der Kopf jeder Seite aus @oepnvnet/style: die Seiten, „Mehr“ mit den Ansichten für Fachleute, die
   * Suche nach Halt, Ort, Linie oder Zug, Teilen und hell oder dunkel. Die Karte steht darin, sobald ihre Seite da ist.
   */

  // Die Karte steht im Menü, sobald der Server ihre Fahrzeuge liefert (fahrzeuge in /karte/konfig, ab Version 0.11.0)
  let karteBereit = $state(false);
  holeEinmal("/karte/konfig").then((k) => (karteBereit = Boolean(k?.fahrzeuge?.stufen?.length))).catch(() => {});
  const EINTRAEGE = $derived([
    { wert: "ueberblick", name: "Überblick", href: "/" },
    { wert: "karte", name: "Karte", href: "/karte", bereit: karteBereit },
    { wert: "verbindung", name: "Reise", href: "/verbindung" },
    { wert: "zahlen", name: "Zahlen", href: "/zahlen" },
  ].filter((e) => e.bereit !== false));
  const MEHR = [
    { wert: "zusammenhaenge", name: "Zusammenhänge", href: "/zusammenhaenge" },
    { wert: "erkunden", name: "Erkunden", href: "/erkunden" },
    { wert: "abfrage", name: "Eigene Frage", href: "/abfrage" },
    { wert: "lage", name: "Lage", href: "/lage" },
    { wert: "aufzuege", name: "Aufzüge", href: "/aufzuege" },
  ];
  // Ein Ort gehört zum Überblick
  const aktuell = $derived(weg.seite === "ort" ? "ueberblick" : weg.seite);

  let gruppen = $state<Suchgruppe<{ wert: string; name: string }>[]>([]);
  let hinweis = $state("");
  const suche = baueSuche({ arten: ARTEN, frage: () => ({ von: tag(-1), bis: tag(0) }), melde: (g, h) => { gruppen = g; hinweis = h; } });
</script>

<Kopf eintraege={EINTRAEGE} mehr={MEHR} {aktuell} {gruppen} {hinweis} onsuche={suche} onwahl={(e) => geh(ziel(e, weg.frage))}>
  {#snippet knoepfe()}<Teilen />{/snippet}
</Kopf>
