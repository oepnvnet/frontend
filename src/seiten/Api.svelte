<script lang="ts">
  import { Knopf, Kurzmeldung, Symbol, Verweis } from "@oepnvnet/style";
  import Laden from "../lib/Laden.svelte";
  import { holeEinmal } from "../lib/daten.ts";
  import { datenBeispiel, fragen, lesbareAdresse, quellen, type Frage } from "./api/api.ts";

  /**
   * Die Daten für eigene Programme: ein Aufruf, der sofort geht, dann je Frage ein Beispiel mit echter Antwort, dazu das
   * Programm für die Kommandozeile, der MCP-Server für KI-Programme, die Grenzen und wie man die Quellen nennt. Fragen,
   * Beispiele und Grenzen kommen aus der Beschreibung des Servers, die Quellen aus /api/v1/daten; ist das gerade nicht zu
   * bekommen, aus seinem Beispiel, denn die Lizenz steht hier immer.
   */
  const herkunft = location.origin;
  const frage = async () => {
    const [d, daten] = await Promise.all([holeEinmal("/api/v1/openapi.json"), holeEinmal("/api/v1/daten").catch(() => null)]);
    return { liste: fragen(d, herkunft), grenzen: d.info["x-grenzen"], daten: daten ?? datenBeispiel(d) };
  };
  const ERSTER = `curl "${herkunft}/api/v1/abfahrten?halt=Hamburg"`;
  const MCP = `${herkunft}/mcp`;
  const BEFEHLE = ['oepnv abfahrten "Köln Hbf"', 'oepnv puenktlichkeit Köln --je stunde', 'oepnv reise "Köln Hbf" "Bonn Hbf"'];

  let meldung = $state("");
  let uhr: ReturnType<typeof setTimeout>;
  // Lässt der Browser das Kopieren nicht zu, ist der Text danach markiert
  async function kopiere(knopf: HTMLElement, text: string) {
    const code = knopf.closest(".befehl")!.querySelector("code")!;
    try {
      await navigator.clipboard.writeText(text);
      meldung = "Kopiert";
    } catch {
      getSelection()?.selectAllChildren(code);
      meldung = "Markiert, kopier es von Hand";
    }
    clearTimeout(uhr);
    uhr = setTimeout(() => (meldung = ""), 2400);
  }

  $effect(() => { document.title = "API | oepnv.net"; });
</script>

{#snippet zeile(text: string)}
  <div class="befehl"><code>{text}</code><Knopf art="text" onclick={(e: MouseEvent) => kopiere(e.currentTarget as HTMLElement, text)}>Kopieren</Knopf></div>
{/snippet}

{#snippet beispiel(f: Frage)}
  <details>
    <summary><span class="pfeil"><Symbol name="weiter" groesse="klein" /></span>{f.frage}</summary>
    <div class="inhalt">
      <p>{f.text}</p>
      {@render zeile(lesbareAdresse(f.adresse))}
      <p><Verweis href={f.adresse} target="_blank" rel="noopener">Im Browser öffnen</Verweis></p>
      {#if f.angaben.length}
        <dl>
          {#each f.angaben as a (a.name)}
            <dt><code>{a.name}</code></dt>
            <dd>{a.text}{a.werte.length ? `: ${a.werte.join(", ")}` : ""}.{a.pflicht ? " Muss dabei sein." : a.vorgabe ? ` Sonst gilt ${a.vorgabe}.` : ""}</dd>
          {/each}
        </dl>
      {/if}
      <h3>Antwort{f.gekuerzt ? ", gekürzt" : ""}</h3>
      <!-- svelte-ignore a11y_no_noninteractive_tabindex (lange Zeilen: auch mit der Tastatur zu schieben) -->
      <pre tabindex="0"><code>{f.antwort}</code></pre>
    </div>
  </details>
{/snippet}

<Laden {frage} zeilen={8}>
  {#snippet children(d)}
    <div class="lauf api">
      <h1>Nutz unsere Daten in deinem eigenen Programm.</h1>
      <p class="lesen">Ohne Anmeldung und ohne Schlüssel: Du rufst eine Adresse auf und bekommst JSON.</p>
      {@render zeile(ERSTER)}

      <h2>Was du fragen kannst</h2>
      <div class="fragen">{#each d.liste as f (f.name)}{@render beispiel(f)}{/each}</div>
      <p>Lange Listen kommen in Seiten: <code>anzahl</code> sagt, wie viele Einträge du willst, <code>weiter</code> nennt die Adresse der nächsten Seite. Stimmt etwas nicht, steht in <code>fehler</code>, was, und in <code>hilfe</code>, wie es geht.</p>
      <p><Verweis href="/api/v1/openapi.json" target="_blank">Beschreibung als OpenAPI-Datei</Verweis></p>

      <h2>Auf der Kommandozeile</h2>
      <p>Das Programm <code>oepnv</code> stellt dieselben Fragen und zeigt Tabellen, mit <code>--json</code> die ganze Antwort. Es läuft unter Windows, macOS und Linux; wie du es einrichtest, steht beim Download.</p>
      <p><Verweis href="https://github.com/oepnvnet/server/releases/latest" target="_blank" rel="noopener">oepnv herunterladen</Verweis></p>
      {#each BEFEHLE as b (b)}{@render zeile(b)}{/each}

      <h2>Für KI-Programme</h2>
      <p>Trag diese Adresse in deinem KI-Programm als MCP-Server ein. Dann kann es selbst nachsehen, was wann fährt und wie pünktlich es ist.</p>
      {@render zeile(MCP)}

      <h2>Wie viel du fragen darfst</h2>
      <p>{d.grenzen} Brauchst du mehr, <Verweis href="https://github.com/oepnvnet/server/issues" target="_blank" rel="noopener">schreib uns auf GitHub</Verweis>.</p>

      {#if d.daten}
        <h2>So nennst du die Quellen</h2>
        <p>Zeigst du die Daten oder gibst du sie weiter, muss dieser Text dabeistehen. Veränderte Daten gibst du unter derselben Lizenz weiter.</p>
        {@render zeile(d.daten.nennung)}
        <dl class="quellen">
          {#each quellen(d.daten.quellen) as q (q.name)}
            <dt><a href={q.url} target="_blank" rel="noopener">{q.name}</a></dt>
            <dd>{#each q.teile as t, i}{i ? "; " : ""}{t.inhalt} ({#if t.href}<a href={t.href} target="_blank" rel="noopener">{t.lizenz}</a>{:else}Lizenz {t.lizenz}{/if}){/each}</dd>
          {/each}
        </dl>
      {/if}
    </div>
  {/snippet}
</Laden>
<div class="meldung"><Kurzmeldung sichtbar={!!meldung}>{meldung}</Kurzmeldung></div>

<style>
  .meldung { position: fixed; left: 50%; bottom: var(--a-5); translate: -50% 0; z-index: 10; pointer-events: none; }
  .api { max-width: 860px; }
  h1 { max-width: 16em; }
  h3 { font-size: var(--t-text); }
  p { max-width: 44em; }
  code { font-family: ui-monospace, "Cascadia Mono", Consolas, Menlo, monospace; font-size: .93em; }
  p code { white-space: nowrap; }

  /* Ein Aufruf zum Kopieren: der Text darf umbrechen, der Knopf bleibt rechts daneben */
  .befehl { display: flex; align-items: center; justify-content: space-between; gap: var(--a-2); padding: 0 var(--a-2) 0 var(--a-4); min-height: var(--h); border-radius: var(--r); background: var(--flaeche); }
  .befehl code { padding: var(--a-3) 0; overflow-wrap: anywhere; min-width: 0; }
  .befehl :global(.knopf) { flex: none; padding: 0 var(--a-3); }
  .lauf > .befehl + .befehl { margin-top: var(--a-2); }

  .fragen { border-bottom: 1px solid var(--linie); }
  details { border-top: 1px solid var(--linie); }
  summary { display: flex; align-items: center; gap: var(--a-2); min-height: 52px; padding: var(--a-2) 0; cursor: pointer; list-style: none; font-size: var(--t-lesen); font-weight: 500; line-height: 1.35; }
  summary::-webkit-details-marker { display: none; }
  .pfeil { display: grid; flex: none; transition: rotate .12s; }
  details[open] .pfeil { rotate: 90deg; }
  .inhalt { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--a-4); padding: var(--a-1) 0 var(--a-6); }

  dl { display: grid; grid-template-columns: max-content minmax(0, 1fr); gap: var(--a-2) var(--a-5); margin: 0; }
  dt { font-weight: 500; }
  dd { margin: 0; color: var(--tinte-2); }
  .quellen { grid-template-columns: minmax(0, 14em) minmax(0, 1fr); margin-top: var(--a-5); }
  .quellen a { color: inherit; text-underline-offset: 3px; text-decoration-color: var(--linie-2); }
  .quellen dd a { white-space: nowrap; }
  .quellen a:hover { text-decoration-color: currentColor; }

  pre { margin: 0; max-height: 420px; overflow: auto; padding: var(--a-4); border-radius: var(--r-ebene); background: var(--flaeche); font-size: var(--t-klein); line-height: 1.55; tab-size: 2; }

  @media (max-width: 640px) {
    dl, .quellen { grid-template-columns: minmax(0, 1fr); gap: 2px; }
    dd { margin-bottom: var(--a-3); }
    .befehl { padding-left: var(--a-3); }
  }
  @media (prefers-reduced-motion: reduce) { .pfeil { transition: none; } }
</style>
