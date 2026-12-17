<script>
  import { Kopf } from "@oepnvnet/style";
  import { hole } from "./daten.js";
  import { ARTEN, gruppenAus, ziel } from "./kopfsuche.js";
  import Teilen from "./Teilen.svelte";
  import { geh, weg } from "./weg.svelte.js";
  import { tag } from "./zeit.js";

  /**
   * Der Kopf jeder Seite aus @oepnvnet/style: die Seiten, „Mehr“ mit den Ansichten für Fachleute und dem Code, die
   * Suche nach Halt, Ort, Linie oder Zug, Teilen und hell oder dunkel. Die Karte steht darin, sobald ihre Seite da ist.
   */
  const gesetzt = typeof document === "undefined" ? "" : document.querySelector('meta[name="quellcode"]')?.content ?? "";
  const quellcode = /^https?:\/\//.test(gesetzt) ? gesetzt : "https://github.com/oepnvnet";

  const EINTRAEGE = [
    { wert: "ueberblick", name: "Überblick", href: "/" },
    { wert: "karte", name: "Karte", href: "/karte", bereit: false }, // vorgemerkt; erscheint mit der Seite
    { wert: "verbindung", name: "Reise", href: "/verbindung" },
    { wert: "zahlen", name: "Zahlen", href: "/zahlen" },
  ].filter((e) => e.bereit !== false);
  const MEHR = [
    { wert: "erkunden", name: "Erkunden", href: "/erkunden" },
    { wert: "abfrage", name: "Eigene Frage", href: "/abfrage" },
    { wert: "lage", name: "Lage", href: "/lage" },
    { wert: "aufzuege", name: "Aufzüge", href: "/aufzuege" },
    { wert: "quellcode", name: "Code ansehen", href: quellcode, extern: true },
  ];
  // Ein Ort gehört zum Überblick
  const aktuell = $derived(weg.seite === "ort" ? "ueberblick" : weg.seite);

  let gruppen = $state([]);
  let hinweis = $state("");
  let uhr, lauf = 0;

  function suche(text) {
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
