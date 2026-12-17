// Was der Fuß über die Aufzeichnung sagt, aus der Antwort von /start/zahlen.

/**
 * aufzeichnung(antwort, vergangenS) → { seit, eintraege, jeSekunde, fahrten, halte, quellen } oder null,
 * wenn die Antwort keine Zahlen trägt. vergangenS: Sekunden seit dem Empfang der Antwort; die Einträge
 * zählen ab dem Stand des Servers (alter_s) mit seiner Rate weiter.
 */
export function aufzeichnung(antwort, vergangenS = 0) {
  if (!antwort || !(antwort.zeilen_gesamt > 0)) return null;
  const rate = Math.max(0, antwort.zeilen_je_s ?? 0);
  const ab = antwort.aufzeichnung_ab ? new Date(antwort.aufzeichnung_ab) : null;
  return {
    seit: ab && !Number.isNaN(ab.getTime())
      ? ab.toLocaleDateString("de-DE", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Berlin" }) : "",
    eintraege: Math.floor(antwort.zeilen_gesamt + rate * (Math.max(0, antwort.alter_s ?? 0) + Math.max(0, vergangenS))),
    jeSekunde: Math.round(rate),
    fahrten: antwort.fahrplan?.fahrten ?? 0,
    halte: antwort.fahrplan?.halte ?? 0,
    quellen: (antwort.echtzeit ?? []).filter((q) => q.aenderungen > 0).length,
  };
}
