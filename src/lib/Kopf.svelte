<script>
  import { Reiter, Rundknopf, Zeichen } from "@oepnvnet/style";
  import Ortssuche from "./Ortssuche.svelte";
  import Teilen from "./Teilen.svelte";
  import { geh, pfad, weg } from "./weg.svelte.js";

  /** Die Leiste über jeder Seite: Zeichen, die Seiten, Suche nach einem Ort, Teilen, hell oder dunkel. */

  // Karte: Adresse und Eintrag sind vorgemerkt; der Eintrag erscheint, sobald die Seite in App.svelte steht
  const SEITEN = [
    { wert: "ueberblick", name: "Überblick", href: "/" },
    { wert: "karte", name: "Karte", href: "/karte", bereit: false },
    { wert: "verbindung", name: "Reise", href: "/verbindung" },
    { wert: "zahlen", name: "Zahlen", href: "/zahlen" },
    { wert: "auswerten", name: "Auswerten", href: "/erkunden" },
  ];
  // Ein Ort gehört zum Überblick, Erkunden, Abfrage und Lage zu Auswerten
  const GEHOERT = { ort: "ueberblick", erkunden: "auswerten", abfrage: "auswerten", lage: "auswerten" };
  const aktuell = $derived(GEHOERT[weg.seite] ?? weg.seite);

  const geraetDunkel = typeof matchMedia === "function" && matchMedia("(prefers-color-scheme: dark)").matches;
  let dunkel = $state((document.documentElement.dataset.modus ?? (geraetDunkel ? "dunkel" : "hell")) === "dunkel");

  function wechsle() {
    dunkel = !dunkel;
    const modus = dunkel ? "dunkel" : "hell";
    document.documentElement.dataset.modus = modus;
    try { localStorage.setItem("modus", modus); } catch { /* gilt dann bis zum Neuladen */ }
  }
</script>

<header class="kopf">
  <a class="marke" href="/" aria-label="oepnv.net, zum Überblick"><Zeichen /></a>
  <Reiter seiten={SEITEN.filter((s) => s.bereit !== false)} wert={aktuell} name="Seiten" />
  <div class="suche"><Ortssuche onwahl={(ort) => geh(pfad("ort", ort, { tag: weg.frage.tag }))} /></div>
  <div class="knoepfe"><Teilen />
  <Rundknopf symbol={dunkel ? "sonne" : "mond"} titel={dunkel ? "Hell anzeigen" : "Dunkel anzeigen"} onclick={wechsle} /></div>
</header>

<style>
  .kopf { display: flex; align-items: center; gap: var(--a-6); height: 76px; margin-bottom: var(--a-5); }
  .marke { display: inline-flex; align-items: center; height: var(--h); color: inherit; border-radius: var(--r); }
  .suche { margin-left: auto; flex: 0 1 320px; min-width: 0; }
  .knoepfe { display: flex; gap: var(--a-1); }
  @media (max-width: 860px) {
    .kopf { flex-wrap: wrap; height: auto; gap: var(--a-2) var(--a-4); padding-top: var(--a-4); margin-bottom: var(--a-4); }
    .marke { margin-right: auto; }
    .suche { order: 3; flex: 1 1 100%; margin: 0; }
    .kopf :global(.reiter) { order: 4; flex: 1 1 100%; }
  }
</style>
