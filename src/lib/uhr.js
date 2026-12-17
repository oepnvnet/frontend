// Stellung der Zeiger einer Bahnhofsuhr für einen Zeitpunkt, in deutscher Ortszeit.

const BERLIN = new Intl.DateTimeFormat("de-DE", { timeZone: "Europe/Berlin", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

/** So lange braucht der Sekundenzeiger für die Runde; den Rest der Minute wartet er oben. */
export const RUNDE_S = 58.5;

/**
 * zeiger(zeitpunkt) → { stunde, minute, sekunde, text }: Winkel in Grad ab 12 Uhr, text als "07:09".
 * Der Minutenzeiger steht auf der vollen Minute, der Stundenzeiger wandert mit den Minuten.
 */
export function zeiger(zeitpunkt) {
  const teile = Object.fromEntries(BERLIN.formatToParts(zeitpunkt).map((t) => [t.type, t.value]));
  const h = Number(teile.hour), m = Number(teile.minute);
  const s = zeitpunkt.getUTCSeconds() + zeitpunkt.getUTCMilliseconds() / 1000; // Sekunden sind in jeder Zeitzone gleich
  return {
    stunde: (h % 12) * 30 + m * 0.5,
    minute: m * 6,
    sekunde: Math.min(s / RUNDE_S, 1) * 360,
    text: `${teile.hour}:${teile.minute}`,
  };
}
