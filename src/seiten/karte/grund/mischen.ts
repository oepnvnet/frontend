// Farben mischen, wie color-mix(in srgb, a, b t) es tut: MapLibre kennt color-mix nicht, die Farben der Karte entstehen
// aber aus den Farben der Seite.

const zuRgb = (farbe: string) => {
  const f = String(farbe).trim();
  const kurz = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/i.exec(f);
  if (kurz) return kurz.slice(1).map((h) => parseInt(h + h, 16));
  const lang = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/i.exec(f);
  if (lang) return lang.slice(1).map((h) => parseInt(h, 16));
  const rgb = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/i.exec(f);
  if (rgb) return rgb.slice(1).map(Number);
  throw new Error(`Farbe nicht lesbar: ${farbe}`);
};

const hex = (rgb: number[]) => "#" + rgb.map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, "0")).join("");

/** a mit dem Anteil t von b gemischt, als #rrggbb. */
export function mische(a: string, b: string, t: number) {
  const x = zuRgb(a), y = zuRgb(b);
  return hex(x.map((v, i) => v + (y[i] - v) * t));
}

/** Relative Helligkeit 0 (schwarz) bis 1 (weiß), um hell und dunkel zu unterscheiden. */
export function helligkeit(farbe: string) {
  const [r, g, b] = zuRgb(farbe).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
