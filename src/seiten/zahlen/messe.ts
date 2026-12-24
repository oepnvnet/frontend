/**
 * Meldet die Breite eines Bildes, sobald sie sich ändert: use:messe={(b) => (breite = b)}. Die Bilder zeichnen in
 * der gemessenen Breite, damit Schrift und Punkte auf jedem Bildschirm gleich groß sind. Ohne ResizeObserver
 * (in Tests) bleibt es bei der Vorgabe des Bildes.
 */
export function messe(knoten: Element, melde: (breite: number) => void) {
  if (typeof ResizeObserver === "undefined") return;
  const waechter = new ResizeObserver(([e]) => melde(Math.round(e.contentRect.width)));
  waechter.observe(knoten);
  return { destroy: () => waechter.disconnect() };
}
