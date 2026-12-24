<script lang="ts">
  import Stoerung from "../lib/Stoerung.svelte";

  // Die Karte lädt erst, wenn jemand sie öffnet: Sie bringt MapLibre und den Grund der Karte mit.
  const seite = import("./Karte.svelte");
</script>

{#await seite}
  <!-- Den Platz der Karte freihalten: Sonst steht der Fuß oben und springt, sobald sie da ist -->
  <div class="platz"></div>
{:then modul}
  <modul.default />
{:catch}
  <Stoerung art="fehler" nochmal={() => location.reload()} />
{/await}

<style>
  .platz { height: calc(100dvh - 72px); min-height: 520px; }
  @media (max-width: 760px) { .platz { height: calc(100dvh - 64px); } }
</style>
