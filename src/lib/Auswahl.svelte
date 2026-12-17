<script>
  import { Feld, Hinweis, Knopf, Liste, Suche, Wahl } from "@oepnvnet/style";
  import { JE_HOECHSTENS, mitWert, ohneWert, parameter, TOLERANZEN, zeitraeume, zeitraumArt } from "./auswahl.js";
  import { hole } from "./daten.js";
  import { setze, weg } from "./weg.svelte.js";
  import { tag, zahl } from "./zeit.js";

  /**
   * Die Auswahl über Erkunden und Abfrage: Zeitraum, Kennzahl, Toleranz, Bedingungen; mit `je` auch, wonach die
   * Abfrage aufteilt. verzeichnis: Antwort von /erkunden/verzeichnis. auswahl: aus leseAuswahl(). Jede Wahl landet
   * in der Adresse. bedingung: die Dimension, für die gerade ein Wert gesucht wird, bindbar (eine Vorlage setzt sie).
   */
  let { verzeichnis, auswahl, je = false, bedingung = $bindable("bahnhof") } = $props();

  const dim = (k) => verzeichnis.dimensionen.find((d) => d.schluessel === k);
  const name = (k) => dim(k)?.name ?? k;
  const KENNZAHLEN = $derived(verzeichnis.kennzahlen.map((k) => ({ wert: k.schluessel, name: k.name })));
  const TOL = TOLERANZEN.map((t) => ({ wert: String(t), name: `${t} ${t === 1 ? "Minute" : "Minuten"}` }));

  // Zeitraum
  const ZEITEN = [...zeitraeume().map(({ wert, name }) => ({ wert, name })), { wert: "zeitraum", name: "Zeitraum" }];
  let eigenerZeitraum = $state(false);
  const zeitArt = $derived(eigenerZeitraum ? "zeitraum" : zeitraumArt(auswahl));
  function waehleZeit(w) {
    eigenerZeitraum = w === "zeitraum";
    const z = zeitraeume().find((x) => x.wert === w);
    if (z) setze({ von: z.von, bis: z.bis });
  }

  // Aufteilen nach (Abfrage): eine Liste je Stelle, die letzte leer zum Ergänzen
  const KEINE = { wert: "", name: "nichts weiter" };
  const aufteilbar = $derived(verzeichnis.pivot_dimensionen?.length ? verzeichnis.pivot_dimensionen : verzeichnis.dimensionen.map((d) => d.schluessel));
  const stellen = $derived(auswahl.je.length < JE_HOECHSTENS ? [...auswahl.je, ""] : auswahl.je);
  function setzeJe(i, wert) {
    const neu = [...auswahl.je];
    if (wert) neu[i] = wert; else neu.splice(i, 1);
    setze({ je: [...new Set(neu.filter(Boolean))].join(",") });
  }

  // Bedingung ergänzen: Dimension, nur oder ohne, dann den Wert suchen
  const SUCHBAR = ["bahnhof", "gemeinde", "linie", "gattung", "betreiber", "verbund", "landkreis", "bundesland", "verkehrsmittel", "zugnummer", "richtung"];
  const BEDINGBAR = $derived(SUCHBAR.filter((k) => dim(k)).map((k) => ({ wert: k, name: name(k) })));
  let richtung = $state("ist");
  let text = $state("");
  let gruppen = $state([]);
  let hinweis = $state(null); // { art, text }: nichts gefunden oder ein Fehler beim Suchen
  let uhr, lauf = 0;

  function suche(t) {
    clearTimeout(uhr);
    const meiner = ++lauf;
    hinweis = null;
    if (!t.trim()) { gruppen = []; return; }
    uhr = setTimeout(async () => {
      try {
        const zeit = auswahl.von ? { von: auswahl.von, bis: auswahl.bis } : { von: tag(0), bis: tag(0) };
        const d = await hole("/editor/werte", { dimension: bedingung, suche: t.trim(), frage: { kennzahl: auswahl.kennzahl, ...zeit, filter: auswahl.bedingungen } });
        if (meiner !== lauf) return;
        const eintraege = (d.werte ?? []).slice(0, 8).map((w) => ({ wert: w.wert, name: w.wert, zusatz: w.halte ? zahl(w.halte) + " Halte" : "" }));
        gruppen = eintraege.length ? [{ name: name(bedingung), eintraege }] : [];
        if (!eintraege.length) hinweis = { art: "sache", text: `Kein Wert für ${name(bedingung)} passt zu „${t.trim()}“ im gewählten Zeitraum. Anders schreiben oder weniger Buchstaben eingeben.` };
      } catch (e) {
        if (meiner === lauf) { gruppen = []; hinweis = { art: "fehler", text: e.message }; }
      }
    }, 250);
  }

  function nimm(e) {
    setze(mitWert(weg.frage, bedingung, richtung, e.wert));
    text = "";
    gruppen = [];
    hinweis = null;
  }
</script>

<div class="auswahl">
  <div class="wahlzeile">
    <!-- Fünf Zeiträume passen auf Telefonen nicht in eine Zeile; dort steht dieselbe Wahl als Liste -->
    <div class="breit-nur"><Wahl optionen={ZEITEN} wert={zeitArt} name="Zeitraum" onwahl={waehleZeit} /></div>
    <div class="schmal-nur feld"><Liste name="Zeitraum" optionen={ZEITEN} wert={zeitArt} onchange={(e) => waehleZeit(e.currentTarget.value)} /></div>
    {#if zeitArt === "zeitraum"}
      <div class="datum"><Feld name="Von" type="date" wert={auswahl.von || tag(0)} max={tag(0)} onchange={(e) => e.currentTarget.value && setze({ von: e.currentTarget.value, bis: auswahl.bis || e.currentTarget.value })} /></div>
      <div class="datum"><Feld name="Bis" type="date" wert={auswahl.bis || tag(0)} max={tag(0)} onchange={(e) => e.currentTarget.value && setze({ bis: e.currentTarget.value, von: auswahl.von || e.currentTarget.value })} /></div>
    {/if}
  </div>

  <div class="felder">
    <div class="feld"><Liste name="Kennzahl" optionen={KENNZAHLEN} wert={auswahl.kennzahl} onchange={(e) => setze({ kennzahl: e.currentTarget.value })} /></div>
    {#if auswahl.kennzahl === "puenktlichkeit"}
      <div class="feld schmal"><Liste name="Pünktlich bis" optionen={TOL} wert={String(auswahl.toleranz)} onchange={(e) => setze({ toleranz: e.currentTarget.value })} /></div>
    {/if}
    {#if je}
      {#each stellen as d, i (i + d)}
        <div class="feld">
          <Liste name={i === 0 ? "Aufteilen nach" : "und nach"} wert={d}
            optionen={[...(d ? [] : [KEINE]), ...aufteilbar.filter((k) => k === d || !auswahl.je.includes(k)).map((k) => ({ wert: k, name: name(k) })), ...(d ? [KEINE] : [])]}
            onchange={(e) => setzeJe(i, e.currentTarget.value)} />
        </div>
      {/each}
    {/if}
  </div>

  <div class="felder">
    <div class="feld"><Liste name="Bedingung" optionen={BEDINGBAR} bind:wert={bedingung} onchange={() => { text = ""; gruppen = []; hinweis = null; }} /></div>
    <Wahl optionen={[{ wert: "ist", name: "nur" }, { wert: "ist_nicht", name: "ohne" }]} bind:wert={richtung} name="Nur oder ohne" />
    <div class="feld breit"><Suche bind:wert={text} platzhalter="{name(bedingung)} suchen" name="{name(bedingung)} suchen" {gruppen} onsuche={suche} onwahl={nimm} /></div>
  </div>

  {#if hinweis}<Hinweis art={hinweis.art}>{hinweis.text}</Hinweis>{/if}

  {#if auswahl.bedingungen.length}
    <div class="bedingungen" aria-label="Bedingungen">
      {#each auswahl.bedingungen as b (parameter(b.dimension, b.operator))}
        <span class="wer">{b.operator === "ist_nicht" ? "ohne" : "nur"} {name(b.dimension)}</span>
        {#each b.werte as w (w)}
          <Knopf art="zweit" symbol="zu" aria-label="{w} entfernen" onclick={() => setze(ohneWert(weg.frage, b.dimension, b.operator, w))}>{w}</Knopf>
        {/each}
      {/each}
    </div>
  {/if}
</div>

<style>
  .auswahl { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--a-4); margin-bottom: var(--a-7); }
  .schmal-nur { display: none; }
  .felder { display: flex; flex-wrap: wrap; align-items: flex-end; gap: var(--a-3) var(--a-4); }
  .feld { flex: 0 1 240px; min-width: 0; }
  .feld.schmal { flex-basis: 160px; }
  .feld.breit { flex: 1 1 280px; }
  .datum { width: 180px; }
  .bedingungen { display: flex; flex-wrap: wrap; align-items: center; gap: var(--a-2) var(--a-3); }
  .wer { font-size: var(--t-klein); color: var(--tinte-2); }
  @media (max-width: 640px) {
    .breit-nur { display: none; }
    .schmal-nur { display: block; }
    .feld, .feld.schmal, .feld.breit, .datum { flex: 1 1 100%; width: 100%; }
  }
</style>
