<script lang="ts">
  import { onMount, tick, untrack } from "svelte";
  import { Fahrzeuglegende, Knopf, Rundknopf, Suche, Wahl } from "@oepnvnet/style";
  import { hole, holeEinmal } from "../lib/daten.ts";
  import { setze, weg } from "../lib/weg.svelte.ts";
  import Fahrzeugauswahl from "./karte/Fahrzeugauswahl.svelte";
  import Fahrzeugtafel from "./karte/Fahrzeugtafel.svelte";
  import { VERKEHR, ansichtAus, frageAus, type Verkehr } from "./karte/adresse.ts";
  import { verlaufZuGrob } from "./karte/kacheln.ts";
  import { suchgruppen, type Suchort, type Treffer } from "./karte/suche.ts";
  import { name, verspaetungKurz } from "./karte/worte.ts";
  import orteAdresse from "./karte/orte.json?url";
  import type { Fahrzeugdetail, Fahrzeugkopf, Kartenfahrzeug, Kartengrund } from "../lib/antworten.ts";
  import type { Serverfehler } from "../lib/typen.ts";
  import type { Kartenbild, Kartenstand, Melde } from "./karte/kartenbild.ts";
  import type { Laderzustand } from "./karte/lader.ts";

  /**
   * Die Karte: jeder Bus und jede Bahn, die gerade fährt, auf ihrem Weg. Über der Karte Suche, Wahl der Fahrzeuge
   * und was die Farben heißen; ein Klick auf ein Fahrzeug zeigt seine Fahrt und die Tafel daneben. Liegen mehrere auf
   * einem Punkt, zeigt er sie als Liste. Welches Fahrzeug gewählt ist, sagt die Adresse.
   */

  const start = ansichtAus(weg.frage);
  let verkehr = $state(start.verkehr);
  let behaelter = $state<HTMLElement>();
  let bild = $state.raw<Kartenbild | null>(null); // kartenbild.ts, sobald geladen
  let orte: Suchort[] | null = null; // Orte für die Suche, erst beim ersten Suchen geladen

  let zustand = $state<Laderzustand | "kaputt">("laedt"); // laedt, bereit, rechnet, fehlt, fehler, start (MapLibre lädt)
  let satz = $state("");
  let meldung = $state(""); // Antwort auf etwas, das jemand wollte und das nicht ging; bleibt, bis jemand sie schließt oder weitermacht
  let langsam = $state(false); // die ersten Fahrzeuge lassen auf sich warten
  let stand = $state<Kartenstand | null>(null);
  let grundFehlt = $state(false); // Straßen und Orte im Hintergrund laden nicht
  let zeiger = $state<{ daten: Kartenfahrzeug; weitere: number } | null>(null); // Fahrzeug unter dem Mauszeiger
  let schild = $state<HTMLElement>(); // das Element mit seinem Namen; kartenbild.ts rückt es in jedem Bild an das Fahrzeug
  let gewaehlt = $state<{ id: string; daten: Fahrzeugkopf } | null>(null);
  let auswahl = $state.raw<Kartenfahrzeug[] | null>(null); // mehrere Fahrzeuge auf einem Punkt, aus denen jemand wählt
  let detail = $state<Fahrzeugdetail | null>(null);
  let detailFehler = $state("");
  let jetzt = $state(Date.now() / 1000);

  let suchtext = $state("");
  let gruppen = $state<ReturnType<typeof suchgruppen>>([]);
  let hinweis = $state("");

  const weniger = typeof matchMedia === "function" ? matchMedia("(prefers-reduced-motion: reduce)") : null;
  const klassen = $derived(VERKEHR.find((v) => v.wert === verkehr)?.klassen ?? VERKEHR[0].klassen);

  onMount(() => {
    let weg_ = false;
    const uhr = setInterval(() => (jetzt = Date.now() / 1000), 15000);
    (async () => {
      try {
        const [modul, kacheln, konfig] = await Promise.all([
          import("./karte/kartenbild.ts"),
          kartengrund(),
          holeEinmal("/karte/konfig").catch(() => null),
        ]);
        if (weg_) return;
        const stufen = konfig?.fahrzeuge?.stufen ?? null;
        bild = modul.baueKarte(behaelter!, {
          kacheln, ansicht: start, stufen, klassen, weniger: Boolean(weniger?.matches),
          hole: (adresse, { signal } = {}) => hole(adresse, undefined, { signal }),
          melde,
        });
        if (import.meta.env.DEV) window.__karte = bild; // für Messung und Fehlersuche beim Entwickeln
        // Ohne Fahrzeuge in /karte/konfig kann der Server sie noch nicht: die Karte zeigt nur den Grund
        if (!stufen?.length) zustand = "fehlt";
        if (start.fahrzeug) waehleNachId(start.fahrzeug, !start.mitte);
      } catch (e) {
        console.error(e);
        zustand = "kaputt";
        satz = /WebGL/i.test(String((e as Error | null)?.message)) ? "Dein Browser kann die Karte nicht zeichnen (WebGL fehlt oder ist ausgeschaltet)." : "Die Karte lässt sich gerade nicht laden. Lade die Seite neu.";
      }
    })();
    const wechsel = () => bild?.weniger(Boolean(weniger?.matches));
    weniger?.addEventListener("change", wechsel);
    return () => { weg_ = true; clearInterval(uhr); weniger?.removeEventListener("change", wechsel); bild?.weg(); };
  });

  /** Die Datei des Kartengrunds (stand.json nennt die aktuelle) als Adresse für MapLibre, oder null. */
  async function kartengrund(): Promise<string | null> {
    try {
      const a = await fetch("/kartengrund/stand.json");
      if (!a.ok) return null;
      const { datei }: Kartengrund = await a.json();
      return /^[\w.-]+\.pmtiles$/.test(datei) ? `pmtiles://${location.origin}/kartengrund/${datei}` : null;
    } catch {
      return null;
    }
  }

  // Das Schild am Fahrzeug unter dem Zeiger: kartenbild.ts stellt es in jedem Bild an seine Stelle
  $effect(() => { bild?.schild(schild ?? null); });

  const melde: Melde = (...ereignis) => {
    const [art, wert] = ereignis;
    if (art === "zustand") {
      if (zustand === "fehlt" && wert.zustand !== "bereit") return;
      zustand = wert.zustand; satz = wert.satz ?? "";
    } else if (art === "stand") {
      // Die Halte des gewählten Fahrzeugs nur mit einem neuen Stand neu holen, nicht bei jedem Verschieben
      const neuerStand = wert.stand !== stand?.stand;
      stand = wert;
      jetzt = Date.now() / 1000;
      if (gewaehlt && neuerStand) ladeDetail(gewaehlt.id);
    } else if (art === "grund") grundFehlt = wert === "fehlt";
    else if (art === "zeige") zeiger = wert;
    else if (art === "bewegt") {
      // Das Fahrzeug bleibt, wie es in der Adresse steht: Beim Zurückgehen bewegt sich die Karte, bevor die Wahl aufgehoben ist
      setze(frageAus({ ...wert, verkehr, fahrzeug: ansichtAus(weg.frage).fahrzeug }), { ersetzen: true });
      // Näher heran: Der Verlauf der gewählten Fahrt war für den alten Zoom vereinfacht und läge neben der Straße
      if (gewaehlt && verlaufZuGrob(detailZoom, wert.zoom)) ladeDetail(gewaehlt.id);
    }
    else if (art === "mehrere") { schliesse(); auswahl = wert; }
    else if (art === "gewaehlt") { if (wert) waehle(wert); else schliesse(); }
    else if (art === "gewaehlt-neu" && wert && gewaehlt) gewaehlt = { id: gewaehlt.id, daten: wert };
  };

  function waehle(daten: Kartenfahrzeug) {
    if (gewaehlt?.id === daten.id) return;
    gewaehlt = { id: daten.id, daten };
    auswahl = null; meldung = "";
    detail = null; detailFehler = "";
    bild?.waehle(daten.id);
    bild?.zeigeFahrt(null);
    setze({ fahrzeug: daten.id });
    ladeDetail(daten.id);
  }

  async function waehleNachId(id: string, passen: boolean) {
    const d = await ladeDetail(id, true);
    if (!d) return;
    auswahl = null; meldung = "";
    gewaehlt = { id, daten: d };
    bild?.waehle(id);
    if (passen && d.halte?.length) {
      // Erst die Tafel, dann passen: Ihr Platz ist dann als Rand der Karte gesetzt (siehe unten)
      await tick();
      const lon = d.halte.map((h) => h.lon), lat = d.halte.map((h) => h.lat);
      bild?.passe([[Math.min(...lon), Math.min(...lat)], [Math.max(...lon), Math.max(...lat)]]);
    }
  }

  let detailLauf = 0;
  let detailZoom: number | null = null; // Zoom, für den der Verlauf der gewählten Fahrt geholt ist
  async function ladeDetail(id: string, erstes = false): Promise<Fahrzeugdetail | null> {
    const meiner = ++detailLauf;
    try {
      const zoom = Math.round(bild?.karte.getZoom() ?? 10);
      // schon beim Fragen merken: Jeder Schritt des Mausrads endet eine Bewegung, sonst fragte jeder noch einmal
      detailZoom = zoom;
      const d = await hole(`/karte/fahrzeug?${new URLSearchParams({ id, zoom: String(zoom) })}`);
      if (meiner !== detailLauf || (!erstes && gewaehlt?.id !== id)) return null;
      detail = d; detailFehler = "";
      bild?.zeigeFahrt(d, Date.now() / 1000);
      return d;
    } catch (e) {
      if (meiner !== detailLauf) return null;
      detailFehler = (e as Serverfehler).status === 404 ? "Diese Fahrt ist zu Ende oder fährt heute nicht." : (e as Serverfehler).message;
      // Aus der Adresse geöffnet, gibt es noch keine Tafel, die den Grund nennen könnte
      if (erstes) { meldung = detailFehler; setze({ fahrzeug: "" }, { ersetzen: true }); }
      return null;
    }
  }

  function schliesse() {
    auswahl = null;
    if (!gewaehlt) return;
    gewaehlt = null; detail = null; detailFehler = ""; detailZoom = null;
    detailLauf++;
    bild?.waehle(null);
    bild?.zeigeFahrt(null);
    setze({ fahrzeug: "" });
  }

  // Die Tafel deckt rechts (breit) oder unten (schmal) einen Teil der Karte zu. Ihr Platz ist Rand der Karte: Die Mitte
  // (aus der Adresse, beim Zoomen mit den Knöpfen, beim Passen einer Fahrt) liegt so im freien Teil, das gewählte
  // Fahrzeug nicht unter der Tafel.
  $effect(() => {
    const offen = Boolean(gewaehlt || auswahl), b = bild;
    if (!b) return;
    const tafel = offen ? behaelter?.parentElement?.querySelector(".tafel") : null;
    // Nur wenn er sich ändert: setPadding hält auch mit denselben Werten einen laufenden Flug der Karte an
    const rand = (right: number, bottom: number) => {
      const jetzt = b.karte.getPadding();
      if (jetzt.right !== right || jetzt.bottom !== bottom) b.karte.setPadding({ top: 0, left: 0, right, bottom });
    };
    if (!tafel) return rand(0, 0);
    const setze = () => {
      const r = tafel.getBoundingClientRect(), breit = innerWidth > 760;
      rand(breit ? Math.round(r.width) : 0, breit ? 0 : Math.round(r.height));
    };
    setze();
    const beobachter = new ResizeObserver(setze);
    beobachter.observe(tafel);
    return () => beobachter.disconnect();
  });

  // Zurück im Verlauf: die Adresse nennt ein anderes oder kein Fahrzeug
  $effect(() => {
    const id = ansichtAus(weg.frage).fahrzeug;
    untrack(() => {
      if (!bild || id === (gewaehlt?.id ?? null)) return;
      if (!id) schliesse();
      else waehleNachId(id, false);
    });
  });

  function waehleVerkehr(w: Verkehr) {
    verkehr = w;
    bild?.klassen(VERKEHR.find((v) => v.wert === w)!.klassen);
    setze({ verkehr: w === "alle" ? "" : w }, { ersetzen: true });
  }

  // ---------- Suche ----------
  let orteLaden: Promise<void> | null = null;
  function suche(text: string) {
    if (!orte && text.trim().length >= 2) {
      // Die Orte kommen beim ersten Suchen; bis dahin findet die Suche Halte und Linien
      orteLaden ??= fetch(orteAdresse).then((a) => a.json()).then((d) => { orte = d.orte; if (suchtext.trim() === text.trim()) suche(text); }).catch(() => { orteLaden = null; });
    }
    gruppen = suchgruppen(text, { orte: orte ?? [], halte: bild?.flotte.halte, fahrzeuge: bild?.flotte.fahrzeuge });
    hinweis = text.trim().length >= 2 && !gruppen.length ? `Nichts gefunden zu „${text.trim()}“. Halte und Linien findet die Suche im gezeigten Ausschnitt, Orte überall.` : "";
  }
  function waehleTreffer(e: Treffer) {
    const [art, wert] = String(e.wert).split("\n");
    if (art === "ort" || art === "halt") {
      const [lon, lat, zoom] = wert.split(",").map(Number);
      bild?.fliege({ center: [lon, lat], zoom });
    } else if (art === "fahrzeug") {
      const f = bild?.flotte.fahrzeuge.get(wert);
      if (f) { waehle(f.daten); const l = bild!.lageVon(wert); if (l) bild!.fliege({ center: l, zoom: Math.max(bild!.karte.getZoom(), 12) }); }
    }
    suchtext = "";
    gruppen = [];
  }

  function zuMir() {
    meldung = "";
    if (!navigator.geolocation) { meldung = "Dein Browser kann deinen Standort nicht nennen."; return; }
    navigator.geolocation.getCurrentPosition(
      (p) => bild?.fliege({ center: [p.coords.longitude, p.coords.latitude], zoom: 14 }),
      (e) => {
        meldung = e.code === e.PERMISSION_DENIED ? "Ohne Freigabe des Standorts geht das nicht. Du kannst sie in den Einstellungen des Browsers erteilen."
          : "Dein Standort ließ sich gerade nicht bestimmen. Versuch es gleich noch einmal.";
      },
      { maximumAge: 60000, timeout: 10000 },
    );
  }

  $effect(() => {
    if (stand || !["laedt", "start"].includes(zustand)) return;
    const uhr = setTimeout(() => (langsam = true), 2000);
    return () => { clearTimeout(uhr); langsam = false; };
  });

  const nurGezaehlt = $derived(stand && stand.fahrzeuge === 0 && stand.gezaehlt > 0);
  const leer = $derived(zustand === "bereit" && stand && stand.fahrzeuge === 0 && stand.gezaehlt === 0);
  const zeigerText = $derived(zeiger ? `${name(zeiger.daten)} nach ${zeiger.daten.ziel}` : "");
  const zeigerSpaet = $derived(zeiger ? verspaetungKurz(zeiger.daten) : null);
</script>

<div class="kartenseite" class:mit-tafel={gewaehlt || auswahl}>
  <div class="leiste">
    <Suche class="suche" name="Ort, Halt oder Linie auf der Karte" platzhalter="Ort, Halt oder Linie" bind:wert={suchtext} {gruppen} {hinweis} onsuche={suche} onwahl={waehleTreffer} />
    {#if zustand !== "fehlt"}
      <Wahl name="Welche Fahrzeuge" optionen={VERKEHR} wert={verkehr} onwahl={waehleVerkehr} />
      <Fahrzeuglegende class="legende" />
    {/if}
  </div>

  <div class="flaeche">
    <div class="karte" bind:this={behaelter}></div>

    {#if zeiger && !gewaehlt && !auswahl}
      <div class="zeiger" bind:this={schild}>
        <b>{zeigerText}</b><span class={zeigerSpaet!.stufe}>{zeigerSpaet!.text}</span>
        {#if zeiger.weitere}<span class="ohne">und {zeiger.weitere} {zeiger.weitere === 1 ? "weiteres" : "weitere"} hier</span>{/if}
      </div>
    {/if}

    {#if meldung}
      <div class="zustand" role="status"><p>{meldung}</p><Rundknopf symbol="zu" titel="Schließen" onclick={() => (meldung = "")} /></div>
    {:else if zustand === "fehlt"}
      <p class="zustand" role="status">Hier siehst du bald jeden Bus und jede Bahn, die gerade fährt, mit ihrer Verspätung.</p>
    {:else if zustand === "rechnet"}
      <p class="zustand" role="status">Die Karte wird gerade berechnet. Die Fahrzeuge erscheinen in ein paar Sekunden von selbst.</p>
    {:else if zustand === "fehler" || zustand === "kaputt"}
      <div class="zustand fehler" role="alert"><p>{satz}</p>{#if zustand === "fehler"}<Knopf art="zweit" onclick={() => bild?.lade()}>Nochmal</Knopf>{/if}</div>
    {:else if satz}
      <p class="zustand" role="status">{satz}</p>
    {:else if langsam}
      <p class="zustand" role="status">Die Fahrzeuge laden noch. Gerade dauert es etwas länger.</p>
    {:else if leer}
      <p class="zustand" role="status">Hier fährt gerade nichts.</p>
    {:else if nurGezaehlt}
      <p class="zustand" role="status">Die grauen Flecken zeigen, wo gerade {verkehr === "bus" ? "Busse" : "Fahrzeuge"} fahren. Zoom näher heran, um jedes einzeln zu sehen.</p>
    {:else if grundFehlt}
      <p class="zustand" role="status">Straßen und Orte laden gerade nicht. Die Fahrzeuge siehst du trotzdem.</p>
    {/if}

    <div class="knoepfe">
      <Rundknopf symbol="plus" titel="Näher heran" onclick={() => bild?.zoome(1)} />
      <Rundknopf symbol="minus" titel="Weiter weg" onclick={() => bild?.zoome(-1)} />
      <Rundknopf symbol="standort" titel="Zu meinem Standort" onclick={zuMir} />
    </div>

    <p class="quelle">© <a href="https://www.openstreetmap.org/copyright" rel="noopener" target="_blank">OpenStreetMap</a>, Orte © GeoBasis-DE / BKG</p>

    {#if gewaehlt}
      <Fahrzeugtafel class="tafel" fahrzeug={gewaehlt.daten} {detail} fehler={detailFehler} {jetzt} onschliessen={schliesse} />
    {:else if auswahl}
      <Fahrzeugauswahl class="tafel" fahrzeuge={auswahl} onwahl={waehle} onschliessen={schliesse} />
    {/if}
  </div>
</div>

<style>
  /* Die Karte füllt den Bildschirm unter Kopf und Leiste, von Rand zu Rand; die Leiste steht im Raster der Seite */
  .kartenseite { display: flex; flex-direction: column; height: calc(100dvh - 72px); min-height: 520px; }
  .leiste { display: flex; flex-wrap: wrap; align-items: center; gap: var(--a-3) var(--a-4); width: 100%; max-width: 1180px; margin: 0 auto; padding: var(--a-3) var(--a-5); }
  .leiste :global(.suche) { flex: 0 1 300px; min-width: 0; }
  .leiste :global(.legende) { flex-basis: 100%; }
  .flaeche { position: relative; flex: 1; min-height: 0; overflow: hidden; background: var(--flaeche); }
  .karte { position: absolute; inset: 0; }
  .karte :global(canvas) { outline: none; }

  .zeiger { position: absolute; left: 0; top: 0; margin: 14px 0 0 14px; display: flex; flex-direction: column; padding: 6px 10px; border-radius: 10px; background: var(--grund);
    border: 1px solid var(--linie); font-size: var(--t-klein); line-height: 1.35; pointer-events: none; white-space: nowrap; }
  .zeiger b { font-weight: 600; }
  .zeiger .gut { color: var(--gut); } .zeiger .zaeh { color: var(--zaeh); } .zeiger .schlecht { color: var(--schlecht); } .zeiger .ohne { color: var(--tinte-2); }

  .zustand { position: absolute; left: 0; right: 0; top: 0; display: flex; align-items: center; justify-content: center; gap: var(--a-4); flex-wrap: wrap;
    min-height: var(--h); padding: var(--a-2) var(--a-5); background: var(--grund); border-bottom: 1px solid var(--linie); text-align: center; font-size: var(--t-text); }
  .zustand p { margin: 0; }
  .zustand.fehler p { color: var(--schlecht); }

  .knoepfe { position: absolute; right: var(--a-4); bottom: var(--a-6); display: flex; flex-direction: column; gap: var(--a-2); }
  .knoepfe :global(button) { background: var(--grund); border: 1px solid var(--linie); }
  /* Auf eigenem Grund in der Farbe der Seite: Kein Fahrzeug fährt durch die Zeile */
  .quelle { position: absolute; left: 0; bottom: 0; margin: 0; padding: 2px var(--a-2); border-top-right-radius: 6px; background: var(--grund); font-size: 11px; line-height: 1.4; color: var(--tinte-2); }
  .quelle a { color: inherit; }

  /* Die Tafel des gewählten Fahrzeugs: rechts über die ganze Höhe, auf schmalen Schirmen unten */
  .flaeche :global(.tafel) { position: absolute; top: 0; right: 0; bottom: 0; width: 380px; border-left: 1px solid var(--linie); }
  .mit-tafel .knoepfe { right: calc(380px + var(--a-4)); }

  @media (max-width: 760px) {
    .kartenseite { height: calc(100dvh - 64px); }
    .leiste { gap: var(--a-2); padding: var(--a-2) var(--a-4) var(--a-3); }
    .leiste :global(.suche) { flex: 1 1 100%; }
    .leiste :global(.legende) { display: grid; grid-template-columns: auto auto; justify-content: start; column-gap: var(--a-4); }
    .flaeche :global(.tafel) { top: auto; left: 0; width: auto; max-height: 55%; border-left: 0; border-top: 1px solid var(--linie); }
    .mit-tafel .knoepfe { display: none; }
    /* Die Tafel deckt unten die Karte zu; die Quelle bleibt sichtbar */
    .mit-tafel .quelle { bottom: auto; top: 0; border-radius: 0 0 6px 0; }
  }
</style>
