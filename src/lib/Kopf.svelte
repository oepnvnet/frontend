<script lang="ts">
  import { Kopf } from "@oepnvnet/style";
  import { hole, holeEinmal } from "./daten.ts";
  import { ARTEN, gruppenAus, ziel } from "./kopfsuche.ts";
  import Teilen from "./Teilen.svelte";
  import { geh, weg } from "./weg.svelte.ts";
  import { tag } from "./zeit.ts";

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
    { wert: "erkunden", name: "Erkunden", href: "/erkunden" },
    { wert: "abfrage", name: "Eigene Frage", href: "/abfrage" },
    { wert: "lage", name: "Lage", href: "/lage" },
    { wert: "aufzuege", name: "Aufzüge", href: "/aufzuege" },
  ];
  // Ein Ort gehört zum Überblick
  const aktuell = $derived(weg.seite === "ort" ? "ueberblick" : weg.seite);

  let gruppen = $state<ReturnType<typeof gruppenAus>>([]);
  let hinweis = $state("");
  let uhr: ReturnType<typeof setTimeout>, lauf = 0;

  function suche(text: string) {
    clearTimeout(uhr);
    const meiner = ++lauf;
    hinweis = "";
    if (text.trim().length < 2) { gruppen = []; return; }
    uhr = setTimeout(async () => {
      const frage = { von: tag(-1), bis: tag(0) };
      const antworten = await Promise.allSettled(ARTEN.map(([dimension]) => hole("/editor/werte", { dimension, suche: text.trim(), frage })));
      if (meiner !== lauf) return;
      gruppen = gruppenAus(antworten.map((a) => (a.status === "fulfilled" ? a.value : null)));
      if (!gruppen.length) {
        const fehler = antworten.find((a) => a.status === "rejected");
        hinweis = fehler ? fehler.reason.message : `Nichts gefunden zu „${text.trim()}“. Schreib es anders oder gib weniger Buchstaben ein.`;
      }
    }, 250);
  }
</script>

<Kopf eintraege={EINTRAEGE} mehr={MEHR} {aktuell} {gruppen} {hinweis} onsuche={suche} onwahl={(e) => geh(ziel(e, weg.frage))}>
  {#snippet knoepfe()}<Teilen />{/snippet}
</Kopf>
