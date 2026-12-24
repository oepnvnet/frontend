import type { Kartenbild } from "./seiten/karte/kartenbild.ts";

declare global {
  interface Window {
    /** Die Karte beim Entwickeln, für Messung und Fehlersuche (Karte.svelte). */
    __karte?: Kartenbild;
  }
}
