<script>
  import { Feld, Fenster, Knopf, Kurzmeldung, Rundknopf } from "@oepnvnet/style";
  import { adresseZumTeilen } from "./weg.svelte.js";

  /**
   * Teilt die Ansicht mit ihrer sauberen Adresse. Auf Telefonen öffnet sich das Teilen-Menü des Geräts, sonst kommt
   * die Adresse in die Zwischenablage. Geht beides nicht, steht sie in einem Fenster zum Kopieren.
   */
  let kopiert = $state(false);
  let offen = $state(false);
  let adresse = $state("");
  let uhr;

  async function teile() {
    adresse = adresseZumTeilen();
    const telefon = typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;
    if (telefon && navigator.share) {
      try {
        await navigator.share({ title: document.title, url: adresse });
        return;
      } catch (e) {
        if (e.name === "AbortError") return; // abgebrochen: nichts weiter
      }
    }
    try {
      await navigator.clipboard.writeText(adresse);
      kopiert = true;
      clearTimeout(uhr);
      uhr = setTimeout(() => (kopiert = false), 2400);
    } catch {
      offen = true;
    }
  }
</script>

<Rundknopf symbol="teilen" titel="Ansicht teilen" onclick={teile} />
<div class="meldung"><Kurzmeldung sichtbar={kopiert}>Link kopiert</Kurzmeldung></div>

<Fenster bind:offen titel="Ansicht teilen">
  <p class="lesen">Der Browser lässt das Kopieren hier nicht zu. Die Adresse markieren und kopieren:</p>
  <Feld name="Adresse" wert={adresse} readonly onfocus={(e) => e.currentTarget.select()} />
  {#snippet knoepfe()}<Knopf onclick={() => (offen = false)}>Fertig</Knopf>{/snippet}
</Fenster>

<style>
  .meldung { position: fixed; left: 50%; bottom: var(--a-5); translate: -50% 0; z-index: 10; pointer-events: none; }
</style>
