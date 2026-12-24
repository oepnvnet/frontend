<script lang="ts">
  import Stoerung from "../lib/Stoerung.svelte";

  // Die Karte lädt erst, wenn jemand sie öffnet: Sie bringt MapLibre und den Grund der Karte mit.
  const seite = import("./Karte.svelte");
</script>

{#await seite then modul}
  <modul.default />
{:catch}
  <Stoerung art="fehler" nochmal={() => location.reload()} />
{/await}
