<script lang="ts">
  import { Feld, Fenster, Knopf, Kurzmeldung, Rundknopf } from "@oepnvnet/style";
  import { holeEinmal } from "./daten.ts";
  import { teilAdresse, vorschauAdresse } from "./teilbild.ts";
  import { weg } from "./weg.svelte.ts";

  /**
   * Teilt die Ansicht: ein Fenster zeigt das Bild, das Messenger und Netzwerke zum Link zeigen, darunter „Link kopieren“
   * und auf Geräten mit eigenem Teilen-Menü „Teilen“. Kennt der Server eigene Texte im Bild (ansicht.vorschau_text im
   * Verzeichnis), steht darüber ein Feld dafür. Lässt der Browser das Kopieren nicht zu, steht die Adresse zum Markieren da.
   */
  let offen = $state(false);
  let kopiert = $state(false);
  let ohneAblage = $state(false);
  let text = $state("");
  let bildText = $state("");
  let textMax = $state(0);
  let uhr: ReturnType<typeof setTimeout>, tipp: ReturnType<typeof setTimeout>;

  const kannTeilen = typeof navigator !== "undefined" && typeof navigator.share === "function";
  const adresse = $derived(teilAdresse(weg, text, typeof location === "undefined" ? "" : location.origin));

  function oeffne() {
    text = bildText = "";
    ohneAblage = false;
    offen = true;
    holeEinmal("/erkunden/verzeichnis").then((v) => (textMax = v?.ansicht?.vorschau_text ? v.ansicht.teilen_text_max ?? 140 : 0), () => {});
  }

  // Das Bild folgt dem Text erst, wenn eine halbe Sekunde nichts getippt wurde
  function tippe(e: Event & { currentTarget: HTMLInputElement }) {
    text = e.currentTarget.value;
    clearTimeout(tipp);
    tipp = setTimeout(() => (bildText = text), 500);
  }

  async function kopiere() {
    try {
      await navigator.clipboard.writeText(adresse);
      offen = false;
      kopiert = true;
      clearTimeout(uhr);
      uhr = setTimeout(() => (kopiert = false), 2400);
    } catch {
      ohneAblage = true;
    }
  }

  async function teile() {
    try {
      await navigator.share({ title: document.title, url: adresse });
      offen = false;
    } catch (e) {
      if ((e as Error).name !== "AbortError") ohneAblage = true;
    }
  }
</script>

<Rundknopf symbol="teilen" titel="Seite teilen" onclick={oeffne} />
<div class="meldung"><Kurzmeldung sichtbar={kopiert}>Link kopiert</Kurzmeldung></div>

<Fenster bind:offen titel="Seite teilen">
  <div class="teilen">
    <!-- Kennt der Server das Bild der Ansicht noch nicht (vor 0.3.25), steht das der Startseite da -->
    <img class="bild" src={vorschauAdresse(weg, bildText)} alt="So erscheint der Link in Messengern und Netzwerken" width="1200" height="630"
      onerror={(e) => { const bild = e.currentTarget as HTMLImageElement; if (!bild.src.endsWith("/vorschau.png")) bild.src = "/vorschau.png"; }} />
    {#if textMax}
      <Feld name="Eigener Text im Bild" wert={text} platzhalter="Was du dazu sagen willst" maxlength={textMax} oninput={tippe} />
    {/if}
    {#if ohneAblage}
      <p class="lesen">Dein Browser lässt das Kopieren hier nicht zu. Markier die Adresse und kopier sie:</p>
      <Feld name="Adresse" wert={adresse} readonly onfocus={(e) => e.currentTarget.select()} />
    {/if}
  </div>
  {#snippet knoepfe()}
    {#if kannTeilen}<Knopf art="zweit" onclick={teile}>Teilen</Knopf>{/if}
    <Knopf onclick={kopiere}>Link kopieren</Knopf>
  {/snippet}
</Fenster>

<style>
  .meldung { position: fixed; left: 50%; bottom: var(--a-5); translate: -50% 0; z-index: 10; pointer-events: none; }
  .teilen { display: grid; gap: var(--a-4); width: min(560px, 100%); }
  /* Das Bild hat seine Höhe, bevor es geladen ist */
  .bild { display: block; width: 100%; height: auto; aspect-ratio: 1200 / 630; border-radius: var(--a-2); background: var(--flaeche); }
</style>
