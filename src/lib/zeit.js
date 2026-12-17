// Tage und Zahlen so, wie die Seite sie zeigt. Tage gelten in deutscher Ortszeit, als JJJJ-MM-TT.

const BERLIN = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit" });

/** Der heutige Tag in Deutschland, `versatz` Tage davor oder danach: tag(-1) ist gestern. */
export function tag(versatz = 0, jetzt = new Date()) {
  const [j, m, t] = BERLIN.format(jetzt).split("-").map(Number);
  return new Date(Date.UTC(j, m - 1, t + versatz)).toISOString().slice(0, 10);
}

const istTag = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s ?? "") && !Number.isNaN(Date.parse(s));

/** Der gewählte Tag aus der Adresse; ohne Angabe, bei Unsinn oder einem Tag in der Zukunft gestern. */
export function gewaehlterTag(frage, jetzt = new Date()) {
  return istTag(frage?.tag) && frage.tag <= tag(0, jetzt) ? frage.tag : tag(-1, jetzt);
}

/** „Gestern“, „Heute“ oder „Am 3. Dezember“: so beginnt ein Satz über den Tag. */
export function tagImSatz(t, jetzt = new Date()) {
  if (t === tag(0, jetzt)) return "Heute";
  if (t === tag(-1, jetzt)) return "Gestern";
  const d = new Date(t + "T12:00:00Z");
  const mitJahr = t.slice(0, 4) !== tag(0, jetzt).slice(0, 4);
  return "Am " + d.toLocaleDateString("de-DE", { day: "numeric", month: "long", year: mitJahr ? "numeric" : undefined, timeZone: "UTC" });
}

/** Zahl in deutscher Schreibweise: zahl(1234.5, 1) → "1.234,5". Fehlt der Wert, ein Strich. */
export function zahl(x, stellen = 0) {
  if (x == null || Number.isNaN(Number(x))) return "–";
  return Number(x).toLocaleString("de-DE", { minimumFractionDigits: stellen, maximumFractionDigits: stellen });
}

/** Große Zahlen in Worten: 16234000 → "16,2 Millionen", 1200000000 → "1,2 Milliarden". Darunter wie `zahl`. */
export function gross(x) {
  if (x == null || Number.isNaN(Number(x))) return "–";
  if (x >= 1e9) return zahl(x / 1e9, 1) + " Milliarden";
  if (x >= 1e6) return zahl(x / 1e6, 1) + " Millionen";
  return zahl(x);
}

/** Wie viele von zehn: 90,1 Prozent → 9. */
export const vonZehn = (anteil) => Math.round(anteil / 10);
