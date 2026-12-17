<script>
  import { zeiger } from "./uhr.js";

  /**
   * Die Uhr am Ende der Linie im Fuß. Sie zeigt die Zeit in Deutschland und geht wie eine Bahnhofsuhr: der
   * Sekundenzeiger braucht 58,5 Sekunden für die Runde, wartet oben, und der Minutenzeiger springt zur vollen Minute.
   * Sie läuft nur, solange sie zu sehen ist. Wer weniger Bewegung wünscht, bekommt sie ohne Sekundenzeiger.
   */
  const STRICHE = Array.from({ length: 12 }, (_, i) => i * 30);
  const ruhig = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

  let z = $state(zeiger(new Date()));
  let uhr;

  $effect(() => {
    let takt;
    const stelle = () => { z = zeiger(new Date()); };
    const laufe = (an) => { clearInterval(takt); if (an) { stelle(); takt = setInterval(stelle, ruhig ? 1000 : 50); } };
    if (typeof IntersectionObserver !== "function") { laufe(true); return () => clearInterval(takt); }
    const blick = new IntersectionObserver(([e]) => laufe(e.isIntersecting));
    blick.observe(uhr);
    return () => { blick.disconnect(); clearInterval(takt); };
  });
</script>

<svg class="uhr" bind:this={uhr} viewBox="0 0 64 64" role="img" aria-label="Es ist {z.text} Uhr in Deutschland">
  <circle cx="32" cy="32" r="32" class="blatt" />
  {#each STRICHE as w (w)}
    <line class="strich" class:viertel={w % 90 === 0} x1="32" y1="4.5" x2="32" y2={w % 90 === 0 ? 10 : 8} transform="rotate({w} 32 32)" />
  {/each}
  <line class="stunde" x1="32" y1="35" x2="32" y2="17" transform="rotate({z.stunde} 32 32)" />
  <line class="minute" x1="32" y1="36" x2="32" y2="9" transform="rotate({z.minute} 32 32)" />
  {#if !ruhig}
    <g class="sekunde" transform="rotate({z.sekunde} 32 32)">
      <line x1="32" y1="39" x2="32" y2="15" />
      <circle cx="32" cy="15" r="2.6" />
    </g>
  {/if}
  <circle cx="32" cy="32" r="1.8" class="achse" />
</svg>

<style>
  .uhr { width: 64px; height: 64px; flex: none; display: block; }
  .blatt { fill: var(--gelb); }
  .strich { stroke: var(--auf-gelb); stroke-width: 1.5; stroke-linecap: round; opacity: .45; }
  .strich.viertel { stroke-width: 2.2; opacity: 1; }
  .stunde, .minute { stroke: var(--auf-gelb); stroke-linecap: round; }
  .stunde { stroke-width: 4; }
  .minute { stroke-width: 3; }
  .sekunde line { stroke: var(--auf-gelb); stroke-width: 1.2; stroke-linecap: round; }
  .sekunde circle { fill: var(--auf-gelb); }
  .achse { fill: var(--auf-gelb); }
</style>
