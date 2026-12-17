<script>
  import { Fahrt } from "@oepnvnet/style";

  /**
   * Eine Fahrt der Tafel. Ohne Echtzeit sagt Fahrt von sich aus „pünktlich“; dann steht dort `ersatz`
   * („Gleis 4, ohne Echtzeit“). Die übrigen Angaben gehen unverändert an Fahrt.
   */
  let { echtzeit = true, ersatz = "", schluessel, ...fahrt } = $props();
</script>

{#if echtzeit}
  <Fahrt {...fahrt} />
{:else}
  <div class="ohne">
    <Fahrt {...fahrt} />
    <small>{ersatz}</small>
  </div>
{/if}

<style>
  /* Die zweite Zeile von Fahrt beginnt nach Minute (32 px) und Abstand (8 px), 24 px unter der ersten */
  .ohne { position: relative; min-width: 0; }
  .ohne :global(.fahrt small) { visibility: hidden; }
  .ohne > small { position: absolute; left: 40px; right: 0; top: 24px; font-size: var(--t-klein); line-height: 16px; color: var(--tinte-2);
    white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
</style>
