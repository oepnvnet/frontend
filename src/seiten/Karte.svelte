<script lang="ts">
  import { onMount, tick, untrack } from "svelte";
  import { Fahrzeuglegende, Knopf, Rundknopf, Suche, Symbol, Wahl } from "@oepnvnet/style";
  import { hole, holeEinmal } from "../lib/daten.ts";
  import { mitUmlauten } from "../lib/ortssuche.ts";
  import { RUHE } from "../lib/suchlauf.ts";
  import { setze, weg } from "../lib/weg.svelte.ts";
  import Ebenentafel from "./karte/Ebenentafel.svelte";
  import Fahrzeugauswahl from "./karte/Fahrzeugauswahl.svelte";
  import Fahrzeugtafel from "./karte/Fahrzeugtafel.svelte";
  import Haltetafel from "./karte/Haltetafel.svelte";
  import Linientafel from "./karte/Linientafel.svelte";
  import Meldungstafel from "./karte/Meldungstafel.svelte";
  import { VERKEHR, ansichtAus, frageAus, type Verkehr } from "./karte/adresse.ts";
  import { angebot, ebenenText, type Ebene } from "./karte/ebenen.ts";
  import { verlaufZuGrob } from "./karte/kacheln.ts";
  import { mitServer, suchgruppen, type Suchort, type Treffer } from "./karte/suche.ts";
  import { name, verspaetungKurz } from "./karte/worte.ts";
  import orteAdresse from "./karte/orte.json?url";
  import type { Ebenenkonfig, Fahrzeugdetail, Fahrzeugkopf, Kartenfahrzeug, Kartengrund, Kartenlinie } from "../lib/antworten.ts";
  import type { Serverfehler } from "../lib/typen.ts";
  import type { Ebenenstand, Kartenbild, Kartenstand, Melde, Stelle } from "./karte/kartenbild.ts";
  import type { Laderzustand } from "./karte/lader.ts";

  /**
   * Die Karte: jeder Bus und jede Bahn, die gerade fährt, auf ihrem Weg, dazu Halte, Ausfälle und was jemand sonst sehen
   * will (Ebenen). Ein Klick auf ein Fahrzeug, einen Halt oder ein Zeichen öffnet die Tafel daneben; von dort geht es zur
   * ganzen Linie. Es ist immer höchstens eines gewählt, und was es ist, sagt die Adresse.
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
  let zeiger = $state<{ daten: Kartenfahrzeug; weitere: number } | { text: string; ausfall?: string } | null>(null); // was unter dem Mauszeiger liegt
  let schild = $state<HTMLElement>(); // das Element mit seinem Namen; kartenbild.ts rückt es in jedem Bild an seine Stelle
  let jetzt = $state(Date.now() / 1000);

  /** Was gewählt ist und welche Tafel offen steht. */
  type Gewaehlt =
    | { art: "fahrzeug"; id: string; daten: Fahrzeugkopf }
    | { art: "auswahl"; fahrzeuge: Kartenfahrzeug[] } // mehrere Fahrzeuge auf einem Punkt, aus denen jemand wählt
    | { art: "halt"; name: string }
    | { art: "linie"; daten: Kartenlinie }
    | { art: "stelle"; stelle: Exclude<Stelle, { art: "halt" }> }
    | { art: "ebenen" };
  let gewaehlt = $state.raw<Gewaehlt | null>(null);
  let detail = $state<Fahrzeugdetail | null>(null);
  let detailFehler = $state("");
  let linienfahrzeuge = $state.raw<Kartenfahrzeug[] | null | "fehlt">(null);

  // ---------- Ebenen ----------
  let konfig = $state.raw<Ebenenkonfig | null>(null);
  let ebenen = $state.raw<Ebene[]>(start.ebenen);
  let ebenenstand = $state.raw<Ebenenstand>({ fehlt: [], zuWeit: [] });
  const kannLinien = $derived(Boolean(konfig?.linie));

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
        const [modul, kacheln, antwort] = await Promise.all([
          import("./karte/kartenbild.ts"),
          kartengrund(),
          holeEinmal("/karte/konfig").catch(() => null),
        ]);
        if (weg_) return;
        const stufen = antwort?.fahrzeuge?.stufen ?? null;
        konfig = antwort?.ebenen ?? null;
        bild = modul.baueKarte(behaelter!, {
          kacheln, ansicht: start, stufen, klassen, weniger: Boolean(weniger?.matches),
          hole: (adresse, { signal } = {}) => hole(adresse, undefined, { signal }), frage: hole,
          ebenen, ebenenkonfig: konfig, melde,
        });
        // Kommt mit der Adresse eine Tafel, ist ihre Mitte die des freien Teils daneben
        if (start.mitte && (start.fahrzeug || start.halt || start.linie)) bild.karte.setPadding(tafelplatz());
        if (import.meta.env.DEV) window.__karte = bild; // für Messung und Fehlersuche beim Entwickeln
        // Ohne Fahrzeuge in /karte/konfig kann der Server sie noch nicht: die Karte zeigt nur den Grund
        if (!stufen?.length) zustand = "fehlt";
        zeigeAusAdresse(!start.mitte);
      } catch (e) {
        console.error(e);
        zustand = "kaputt";
        satz = /WebGL/i.test(String((e as Error | null)?.message)) ? "Dein Browser kann die Karte nicht zeichnen (WebGL fehlt oder ist ausgeschaltet)." : "Die Karte lässt sich gerade nicht laden. Lade die Seite neu.";
      }
    })();
    const wechsel = () => bild?.weniger(Boolean(weniger?.matches));
    weniger?.addEventListener("change", wechsel);
    return () => { weg_ = true; clearInterval(uhr); clearTimeout(suchuhr); suchlauf?.abort(); weniger?.removeEventListener("change", wechsel); bild?.weg(); };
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

  // Das Schild an dem, was unter dem Zeiger liegt: kartenbild.ts stellt es in jedem Bild an seine Stelle
  $effect(() => { bild?.schild(schild ?? null); });

  let haltname = $state<HTMLElement>(); // der Name des gewählten Halts, über den Fahrzeugen
  $effect(() => { bild?.haltname(haltname ?? null); });

  const fahrzeugId = () => (gewaehlt?.art === "fahrzeug" ? gewaehlt.id : null);

  const melde: Melde = (...ereignis) => {
    const [art, wert] = ereignis;
    if (art === "zustand") {
      if (zustand === "fehlt" && wert.zustand !== "bereit") return;
      zustand = wert.zustand; satz = wert.satz ?? "";
    } else if (art === "stand") {
      // Die Halte des gewählten Fahrzeugs nur mit einem neuen Stand neu holen, nicht bei jedem Verschieben
      const neuerStand = wert.stand !== stand?.stand, id = fahrzeugId();
      stand = wert;
      jetzt = Date.now() / 1000;
      if (id && neuerStand) ladeDetail(id);
    } else if (art === "grund") grundFehlt = wert === "fehlt";
    else if (art === "zeige") zeiger = wert;
    else if (art === "ebenen") ebenenstand = wert;
    else if (art === "linienfahrzeuge") linienfahrzeuge = wert ?? "fehlt";
    else if (art === "bewegt") {
      // Was gewählt ist, bleibt, wie es in der Adresse steht: Beim Zurückgehen bewegt sich die Karte, bevor die Wahl aufgehoben ist
      setze(frageAus({ ...wert, verkehr, fahrzeug: ansichtAus(weg.frage).fahrzeug }), { ersetzen: true });
      // Näher heran: Der Verlauf der gewählten Fahrt oder Linie war für den alten Zoom vereinfacht und läge neben der Straße
      const id = fahrzeugId();
      if (id && verlaufZuGrob(detailZoom, wert.zoom)) ladeDetail(id);
      if (gewaehlt?.art === "linie" && verlaufZuGrob(linienZoom, wert.zoom)) ladeLinie(gewaehlt.daten.linie_seite, gewaehlt.daten.mitte.join());
    }
    else if (art === "mehrere") { schliesse(); gewaehlt = { art: "auswahl", fahrzeuge: wert }; holeHervor([wert[0].lon, wert[0].lat]); }
    else if (art === "gewaehlt") { if (wert) { waehle(wert); holeHervor(bild?.lageVon(wert.id) ?? [wert.lon, wert.lat]); } else schliesse(); }
    else if (art === "gewaehlt-neu" && wert && gewaehlt?.art === "fahrzeug") gewaehlt = { ...gewaehlt, daten: wert };
    else if (art === "stelle") {
      if (wert.art === "halt") waehleHalt(wert.name, [wert.lon, wert.lat]);
      else { schliesse(); meldung = ""; bild?.zeigeHalt([wert.lon, wert.lat]); gewaehlt = { art: "stelle", stelle: wert }; }
      holeHervor([wert.lon, wert.lat]);
    }
  };

  // ---------- Wählen ----------
  /** Räumt weg, was gewählt war, ohne die Adresse anzufassen. */
  function raeume() {
    detailLauf++; linienLauf++;
    detail = null; detailFehler = ""; detailZoom = null; linienZoom = null; linienfahrzeuge = null;
    bild?.waehle(null);
    bild?.zeigeLinie(null);
    bild?.zeigeFahrt(null);
    bild?.zeigeHalt(null);
    gewaehlt = null; meldung = "";
  }
  /** Schreibt in die Adresse, was gewählt ist; jede Wahl ist ein Schritt, den „Zurück“ rückgängig macht. */
  const merke = (w: { fahrzeug?: string; halt?: string; linie?: string; bei?: string }, ersetzen = false) => setze({ fahrzeug: "", halt: "", linie: "", bei: "", ...w }, { ersetzen });

  function schliesse() {
    if (!gewaehlt) return;
    const inAdresse = ["fahrzeug", "halt", "linie"].includes(gewaehlt.art);
    raeume();
    if (inAdresse) merke({});
  }

  function waehle(daten: Kartenfahrzeug) {
    if (fahrzeugId() === daten.id) return;
    raeume();
    gewaehlt = { art: "fahrzeug", id: daten.id, daten };
    bild?.waehle(daten.id);
    merke({ fahrzeug: daten.id });
    ladeDetail(daten.id);
  }

  /** Wählt eine Fahrt, die vielleicht nicht im Bild ist: aus der Adresse, von der Tafel eines Halts. passen: die ganze Fahrt ins Bild. */
  async function waehleNachId(id: string, passen: boolean, eintragen = false) {
    const d = await ladeDetail(id, true);
    if (!d) return;
    raeume();
    gewaehlt = { art: "fahrzeug", id, daten: d };
    detail = d; detailZoom = Math.round(bild?.karte.getZoom() ?? 10);
    bild?.waehle(id);
    bild?.zeigeFahrt(d, Date.now() / 1000);
    if (eintragen) merke({ fahrzeug: id });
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
      if (!erstes) detailZoom = zoom;
      const d = await hole(`/karte/fahrzeug?${new URLSearchParams({ id, zoom: String(zoom) })}`);
      if (meiner !== detailLauf || (!erstes && fahrzeugId() !== id)) return null;
      if (erstes) return d;
      detail = d; detailFehler = "";
      bild?.zeigeFahrt(d, Date.now() / 1000);
      return d;
    } catch (e) {
      if (meiner !== detailLauf) return null;
      const text = (e as Serverfehler).status === 404 ? "Diese Fahrt ist zu Ende oder fährt heute nicht." : (e as Serverfehler).message;
      // Aus der Adresse geöffnet, gibt es noch keine Tafel, die den Grund nennen könnte
      if (erstes) { meldung = text; if (ansichtAus(weg.frage).fahrzeug === id) merke({}, true); } else detailFehler = text;
      return null;
    }
  }

  let linienLauf = 0;
  let linienZoom: number | null = null;
  // Eine Linie ist das Einzige, was man dann ansieht: feiner, als der Server sie bei diesem Zoom sonst zeichnet
  const LINIE_FEINER = 2;
  /** Holt den Weg einer Linie; bei: „Breite,Länge“ wählt den Ort, wenn es den Namen mehrfach gibt. */
  async function ladeLinie(seite: string, bei: string): Promise<Kartenlinie | null> {
    const meiner = ++linienLauf, zoom = Math.round(bild?.karte.getZoom() ?? 10);
    if (gewaehlt?.art === "linie") linienZoom = zoom;
    try {
      const d = await hole(`/karte/linie?${new URLSearchParams({ name: seite, zoom: String(zoom + LINIE_FEINER), ...(bei ? { bei } : {}) })}`);
      if (meiner !== linienLauf) return null;
      if (gewaehlt?.art === "linie" && gewaehlt.daten.linie_seite === d.linie_seite) { gewaehlt = { art: "linie", daten: d }; bild?.zeigeLinie(d); }
      return d;
    } catch (e) {
      if (meiner === linienLauf) {
        meldung = (e as Serverfehler).status === 404 ? "Diese Linie fährt gerade nirgends." : (e as Serverfehler).message;
        if (ansichtAus(weg.frage).linie === seite) merke({}, true);
      }
      return null;
    }
  }
  async function waehleLinie(seite: string, bei = "", { eintragen = true, passen = true } = {}) {
    meldung = "";
    const d = await ladeLinie(seite, bei);
    if (!d) return;
    raeume();
    linienZoom = Math.round(bild?.karte.getZoom() ?? 10);
    gewaehlt = { art: "linie", daten: d };
    bild?.zeigeLinie(d);
    if (eintragen) merke({ linie: seite, bei: d.mehrfach ? d.mitte.map((x) => x.toFixed(2)).join() : "" });
    if (passen) { await tick(); const [w, s, o, n] = d.rahmen; bild?.passe([[w, s], [o, n]]); }
  }
  // Ohne eigene Stelle ist die Linie gemeint, die der Mitte der Karte am nächsten fährt
  const hier = () => { const c = bild?.karte.getCenter(); return c ? `${c.lat.toFixed(4)},${c.lng.toFixed(4)}` : ""; };
  function linieVomFahrzeug(seite: string) {
    const h = detail?.halte[0];
    waehleLinie(seite, h ? `${h.lat},${h.lon}` : hier());
  }

  function waehleHalt(name: string, wo: [number, number] | null, eintragen = true) {
    raeume();
    gewaehlt = { art: "halt", name };
    if (wo) bild?.zeigeHalt(wo, name);
    if (eintragen) merke({ halt: name });
  }

  /** Öffnet, was die Adresse nennt. springe: Die Adresse nennt keine Mitte, also dorthin. */
  async function zeigeAusAdresse(springe: boolean) {
    const a = ansichtAus(weg.frage);
    if (a.fahrzeug) return waehleNachId(a.fahrzeug, springe);
    if (a.linie) return waehleLinie(a.linie, a.bei ?? (springe ? "" : hier()), { eintragen: false, passen: springe });
    if (!a.halt) return raeume();
    waehleHalt(a.halt, null, false);
    // Wo der Halt liegt, weiß die Suche; ohne sie steht nur die Tafel da
    const d = await hole(`/karte/suche?${new URLSearchParams({ text: a.halt })}`).catch(() => null);
    const h = d?.halte.find((x) => x.name === a.halt);
    if (!h || gewaehlt?.art !== "halt" || gewaehlt.name !== a.halt) return;
    bild?.zeigeHalt([h.lon, h.lat], a.halt);
    if (springe) bild?.fliege({ center: [h.lon, h.lat], zoom: 15.5 });
  }

  // Zurück im Verlauf: Die Adresse nennt etwas anderes oder nichts
  $effect(() => {
    const a = ansichtAus(weg.frage);
    untrack(() => {
      if (!bild) return;
      const g = gewaehlt;
      const gleich = a.fahrzeug ? g?.art === "fahrzeug" && g.id === a.fahrzeug
        : a.linie ? g?.art === "linie" && g.daten.linie_seite === a.linie
          : a.halt ? g?.art === "halt" && g.name === a.halt
            : !g || !["fahrzeug", "linie", "halt"].includes(g.art);
      if (!gleich) zeigeAusAdresse(false);
    });
  });

  /** So viel der Karte deckt die Tafel zu: rechts in Pixeln, auf schmalen Schirmen unten höchstens als Anteil (Stile unten). */
  const TAFEL_BREIT = 380, TAFEL_HOCH = 0.55;
  // Schmal gilt gleich der größte Platz der Tafel: Sie wächst, wenn ihre Zeilen kommen, und dann fliegt die Karte schon
  const tafelplatz = () => (innerWidth > 760 ? { top: 0, left: 0, right: TAFEL_BREIT, bottom: 0 } : { top: 0, left: 0, right: 0, bottom: Math.round(behaelter!.clientHeight * TAFEL_HOCH) });
  /** Was jemand auf der Karte angetippt hat, rückt gerade so weit, dass die Tafel es nicht zudeckt. */
  const holeHervor = (ort: [number, number]) => tick().then(() => bild?.holeHervor(ort));
  // Die Tafel deckt rechts (breit) oder unten (schmal) einen Teil der Karte zu. Ihr Platz ist Rand der Karte: Beim Zoomen
  // mit den Knöpfen und beim Passen einer Fahrt liegt die Mitte so im freien Teil. Das Bild bleibt dabei stehen, wenn die
  // Tafel auf- oder zugeht.
  $effect(() => {
    const offen = Boolean(gewaehlt), b = bild;
    if (!b) return;
    const setze = () => b.rand(offen ? tafelplatz() : { top: 0, left: 0, right: 0, bottom: 0 });
    setze();
    if (!offen) return;
    const beobachter = new ResizeObserver(setze);
    beobachter.observe(behaelter!);
    return () => beobachter.disconnect();
  });

  function waehleVerkehr(w: Verkehr) {
    verkehr = w;
    bild?.klassen(VERKEHR.find((v) => v.wert === w)!.klassen);
    setze({ verkehr: w === "alle" ? "" : w }, { ersetzen: true });
  }
  function schalteEbene(e: Ebene, an: boolean) {
    ebenen = an ? [...ebenen, e] : ebenen.filter((x) => x !== e);
    bild?.ebenen(ebenen);
    setze({ ebenen: ebenenText(ebenen) }, { ersetzen: true });
  }

  // ---------- Suche ----------
  let orteLaden: Promise<void> | null = null, suchuhr: ReturnType<typeof setTimeout> | undefined, suchlauf: AbortController | null = null;
  let serverSucht = true; // false: Dieser Server hat keine Suche für die Karte
  function suche(text: string) {
    clearTimeout(suchuhr);
    suchlauf?.abort();
    const t = text.trim();
    if (!orte && t.length >= 2) {
      // Die Orte kommen beim ersten Suchen
      orteLaden ??= fetch(orteAdresse).then((a) => a.json()).then((d) => { orte = d.orte; if (suchtext.trim() === t) suche(text); }).catch(() => { orteLaden = null; });
    }
    if (t.length < 2) { gruppen = []; hinweis = ""; return; }
    const nah = suchgruppen(text, { orte: orte ?? [], halte: bild?.flotte.halte, fahrzeuge: bild?.flotte.fahrzeuge });
    if (!serverSucht) return zeigeTreffer(nah, t);
    // Orte sofort; Halte und Linien, sobald der Server antwortet. Bis dahin bleibt stehen, was da war: So flackert die Liste nicht
    const vorher = gruppen.filter((g) => g.name !== "Orte");
    gruppen = [...nah.filter((g) => g.name === "Orte"), ...vorher];
    hinweis = "";
    const lauf = (suchlauf = new AbortController());
    suchuhr = setTimeout(async () => {
      try {
        const d = await hole(`/karte/suche?${new URLSearchParams({ text: mitUmlauten(t) })}`, undefined, { signal: lauf.signal });
        zeigeTreffer(mitServer(nah, d, bild?.karte.getCenter()), t);
      } catch (e) {
        if (lauf.signal.aborted) return;
        if ((e as Serverfehler).status === 404) serverSucht = false;
        zeigeTreffer(nah, t);
      }
    }, RUHE);
  }
  function zeigeTreffer(g: typeof gruppen, text: string) {
    gruppen = g;
    hinweis = g.length ? "" : `Nichts gefunden zu „${text}“. Schreib es anders oder gib weniger Buchstaben ein.`;
  }
  function waehleTreffer(e: Treffer) {
    const [art, wert] = String(e.wert).split("\n");
    if (art === "ort" || art === "halt") {
      const [lon, lat, zoom] = wert.split(",").map(Number);
      if (art === "halt") waehleHalt(e.name, [lon, lat]);
      else schliesse();
      tick().then(() => bild?.fliege({ center: [lon, lat], zoom }));
    } else if (art === "linie") {
      if (kannLinien) waehleLinie(e.linieSeite!, wert);
      else { const [lat, lon] = wert.split(",").map(Number); bild?.fliege({ center: [lon, lat], zoom: 12 }); }
    } else if (art === "fahrzeug") {
      const f = bild?.flotte.fahrzeuge.get(wert);
      const l = bild?.lageVon(wert);
      if (f) waehle(f.daten);
      if (l) tick().then(() => bild?.fliege({ center: l, zoom: Math.max(bild.karte.getZoom(), 12) }));
    }
    suchtext = "";
    gruppen = [];
  }

  function zuMir() {
    meldung = "";
    if (!navigator.geolocation) { meldung = "Dein Browser kann deinen Standort nicht nennen."; return; }
    navigator.geolocation.getCurrentPosition(
      (p) => {
        const wo: [number, number] = [p.coords.longitude, p.coords.latitude];
        bild?.zeigeIch(wo);
        bild?.fliege({ center: wo, zoom: 15 });
      },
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
  const zeigerFahrzeug = $derived(zeiger && "daten" in zeiger ? zeiger : null);
  const zeigerText = $derived(!zeiger ? "" : "text" in zeiger ? zeiger.text : `${name(zeiger.daten)} nach ${zeiger.daten.ziel}`);
  const zeigerSpaet = $derived(zeigerFahrzeug ? verspaetungKurz(zeigerFahrzeug.daten) : null);
  /** Wer die Daten der gezeigten Ebenen liefert, will genannt sein. */
  const quellen = $derived([
    ebenen.includes("warnungen") && "Warnungen: BBK (NINA), Deutscher Wetterdienst", ebenen.includes("baustellen") && konfig?.baustellen && "Baustellen: Die Autobahn GmbH des Bundes",
    ebenen.includes("aufzuege") && konfig?.aufzuege && "Aufzüge: DB InfraGO", ebenen.includes("leihen") && konfig?.leihen && "Leihfahrzeuge: MobiData BW, Anbieter",
  ].filter(Boolean));
</script>

<div class="kartenseite" class:mit-tafel={gewaehlt}>
  <div class="leiste">
    <Suche class="suche" name="Ort, Halt oder Linie auf der Karte" platzhalter="Ort, Halt oder Linie" bind:wert={suchtext} {gruppen} {hinweis} onsuche={suche} onwahl={waehleTreffer} />
    {#if zustand !== "fehlt"}
      <div class="verkehr"><Wahl name="Welche Fahrzeuge" optionen={VERKEHR} wert={verkehr} onwahl={waehleVerkehr} /></div>
      <button type="button" class="mehr" title="Mehr zeigen" aria-label="Mehr zeigen" aria-expanded={gewaehlt?.art === "ebenen"} onclick={() => { if (gewaehlt?.art === "ebenen") schliesse(); else { schliesse(); gewaehlt = { art: "ebenen" }; } }}>
        <Symbol name="ebenen" /><span>Mehr zeigen</span>
      </button>
      <Fahrzeuglegende class="legende" />
    {/if}
  </div>

  <div class="flaeche">
    <div class="karte" bind:this={behaelter}></div>

    {#if gewaehlt?.art === "halt"}<div class="haltname" bind:this={haltname}>{gewaehlt.name}</div>{/if}
    {#if zeiger}
      <div class="zeiger" bind:this={schild}>
        <b>{zeigerText}</b>{#if zeigerSpaet}<span class={zeigerSpaet.stufe}>{zeigerSpaet.text}</span>{/if}
        {#if "text" in zeiger && zeiger.ausfall}<span class="schlecht">{zeiger.ausfall}</span>{/if}
        {#if zeigerFahrzeug?.weitere}<span class="ohne">und {zeigerFahrzeug.weitere} {zeigerFahrzeug.weitere === 1 ? "weiteres" : "weitere"} hier</span>{/if}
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

    <!-- Neu gezeichnet statt verschoben: auf dem Telefon steht sie unten, mit einer Tafel oben -->
    {#key !!gewaehlt}<p class="quelle">© <a href="https://www.openstreetmap.org/copyright" rel="noopener" target="_blank">OpenStreetMap</a>, Orte © GeoBasis-DE / BKG{#each quellen as q}{", "}{q}{/each}</p>{/key}

    {#if gewaehlt?.art === "fahrzeug"}
      <Fahrzeugtafel class="tafel" fahrzeug={gewaehlt.daten} {detail} fehler={detailFehler} {jetzt} onlinie={kannLinien ? linieVomFahrzeug : undefined} onschliessen={schliesse} />
    {:else if gewaehlt?.art === "auswahl"}
      <Fahrzeugauswahl class="tafel" fahrzeuge={gewaehlt.fahrzeuge} onwahl={waehle} onschliessen={schliesse} />
    {:else if gewaehlt?.art === "halt"}
      <Haltetafel class="tafel" halt={gewaehlt.name} {jetzt} mitAufzuegen={Boolean(konfig?.aufzuege)} onfahrt={(id) => waehleNachId(id, true, true)} onlinie={kannLinien ? (l) => waehleLinie(l, hier()) : undefined} onschliessen={schliesse} />
    {:else if gewaehlt?.art === "linie"}
      <Linientafel class="tafel" linie={gewaehlt.daten} fahrzeuge={linienfahrzeuge} onwahl={(f) => { waehle(f); bild?.fliege({ center: [f.lon, f.lat], zoom: Math.max(bild.karte.getZoom(), 13) }); }} onschliessen={schliesse} />
    {:else if gewaehlt?.art === "stelle"}
      <Meldungstafel class="tafel" stelle={gewaehlt.stelle} onschliessen={schliesse} />
    {:else if gewaehlt?.art === "ebenen"}
      <Ebenentafel class="tafel" angebot={angebot(konfig)} an={ebenen} stand={ebenenstand} {verkehr} onverkehr={waehleVerkehr} onwechsel={schalteEbene} onschliessen={schliesse} />
    {/if}
  </div>
</div>

<style>
  /* Die Karte füllt den Bildschirm unter Kopf und Leiste, von Rand zu Rand; die Leiste steht im Raster der Seite */
  .kartenseite { display: flex; flex-direction: column; height: calc(100dvh - 72px); min-height: 520px; }
  .leiste { display: flex; flex-wrap: wrap; align-items: center; gap: var(--a-3) var(--a-4); width: 100%; max-width: 1180px; margin: 0 auto; padding: var(--a-3) var(--a-5); }
  .leiste :global(.suche) { flex: 0 1 300px; min-width: 0; }
  .leiste :global(.legende) { flex-basis: 100%; }
  .mehr { display: inline-flex; align-items: center; justify-content: center; gap: var(--a-2); height: var(--h); margin-left: auto; padding: 0 var(--a-4); border: 1px solid var(--linie-2); border-radius: var(--r); background: none; color: var(--tinte); font-weight: 500; white-space: nowrap; cursor: pointer; transition: background-color .12s; }
  .mehr:hover, .mehr[aria-expanded="true"] { background: var(--flaeche); }
  .flaeche { position: relative; flex: 1; min-height: 0; overflow: hidden; background: var(--flaeche); }
  .karte { position: absolute; inset: 0; }
  .karte :global(canvas) { outline: none; }

  .zeiger { position: absolute; left: 0; top: 0; margin: 14px 0 0 14px; display: flex; flex-direction: column; padding: 6px 10px; border-radius: 10px; background: var(--grund);
    border: 1px solid var(--linie); font-size: var(--t-klein); line-height: 1.35; pointer-events: none; white-space: nowrap; }
  .zeiger b { font-weight: 600; }
  .zeiger .gut { color: var(--gut); } .zeiger .zaeh { color: var(--zaeh); } .zeiger .schlecht { color: var(--schlecht); } .zeiger .ohne { color: var(--tinte-2); }

  .haltname { position: absolute; left: 0; top: 0; margin-top: -16px; padding: 4px 10px; border-radius: 10px; background: var(--tinte); color: var(--grund); font-size: var(--t-klein); font-weight: 600; line-height: 1.35;
    width: max-content; max-width: min(280px, 100% - 32px); text-align: center; pointer-events: none; }

  .zustand { position: absolute; left: 0; right: 0; top: 0; display: flex; align-items: center; justify-content: center; gap: var(--a-4); flex-wrap: wrap;
    min-height: var(--h); padding: var(--a-2) var(--a-5); background: var(--grund); border-bottom: 1px solid var(--linie); text-align: center; font-size: var(--t-text); }
  .zustand p { margin: 0; }
  .zustand.fehler p { color: var(--schlecht); }

  .knoepfe { position: absolute; right: var(--a-4); bottom: var(--a-6); display: flex; flex-direction: column; gap: var(--a-2); }
  .knoepfe :global(button) { background: var(--grund); border: 1px solid var(--linie); }
  /* Auf eigenem Grund in der Farbe der Seite: Kein Fahrzeug fährt durch die Zeile */
  .quelle { position: absolute; left: 0; bottom: 0; margin: 0; padding: 2px var(--a-2); border-top-right-radius: 6px; background: var(--grund); font-size: 11px; line-height: 1.4; color: var(--tinte-2); }
  .quelle a { color: inherit; }

  /* Die Tafel des gewählten Fahrzeugs: rechts über die ganze Höhe, auf schmalen Schirmen unten (TAFEL_BREIT, TAFEL_HOCH) */
  .flaeche :global(.tafel) { position: absolute; top: 0; right: 0; bottom: 0; width: 380px; border-left: 1px solid var(--linie); }
  .mit-tafel .knoepfe { right: calc(380px + var(--a-4)); }

  @media (max-width: 760px) {
    .kartenseite { height: calc(100dvh - 64px); }
    .leiste { gap: var(--a-2); padding: var(--a-2) var(--a-4) var(--a-3); }
    .leiste :global(.suche) { flex: 1 1 0; }
    /* Wahl und Farben stehen schmal in der Tafel „Auf der Karte zeigen“: So bleibt der Karte der Platz */
    .verkehr, .leiste :global(.legende), .mehr span { display: none; }
    .mehr { width: var(--h); padding: 0; }
    .flaeche :global(.tafel) { top: auto; left: 0; width: auto; max-height: 55%; border-left: 0; border-top: 1px solid var(--linie); }
    .mit-tafel .knoepfe { display: none; }
    /* Die Tafel deckt unten die Karte zu; die Quelle bleibt sichtbar */
    .mit-tafel .quelle { bottom: auto; top: 0; border-radius: 0 0 6px 0; }
  }
</style>
