// Erkunden: was die Seite aus den Antworten von /erkunden/abfrage, /erkunden/karte und /muster/gleiswechsel sagt.

import { prozent, stufe } from "@oepnvnet/style";
import { gross, zahl } from "../../lib/zeit.js";

const wert = (d, k) => d?.kacheln?.find((x) => x.kennzahl === k)?.wert ?? null;

/**
 * Die Überschrift für die gewählte Kennzahl in drei Teilen, damit die Zahl ihre Farbe bekommt:
 * { vorne, zahl, hinten, stufe }. null, wenn die Kennzahl keinen Wert hat.
 */
export function kopfsatz(d, kennzahl, toleranz) {
  const w = wert(d, kennzahl);
  if (w == null) return null;
  switch (kennzahl) {
    case "puenktlichkeit": return { vorne: "", zahl: prozent(w, 1), hinten: ` der Halte waren höchstens ${toleranz} ${toleranz === 1 ? "Minute" : "Minuten"} verspätet.`, stufe: stufe(w) };
    case "mittel": return { vorne: "Im Mittel kamen Bus und Bahn ", zahl: `${zahl(w, 1)} Minuten`, hinten: " später an.", stufe: "" };
    case "p90": return { vorne: "9 von 10 Halten waren höchstens ", zahl: `${zahl(w, 1)} Minuten`, hinten: " verspätet.", stufe: "" };
    case "ausfall": return { vorne: "", zahl: prozent(w, 1), hinten: " der Halte fielen aus.", stufe: "" };
    case "echtzeitanteil": return { vorne: "Für ", zahl: prozent(w, 1), hinten: " der Halte gab es Echtzeit.", stufe: "" };
    case "halte": return { vorne: "", zahl: gross(w), hinten: " Halte im gewählten Ausschnitt.", stufe: "" };
    default: return { vorne: "", zahl: zahl(w, 1), hinten: "", stufe: "" };
  }
}

/** Die übrigen Kennzahlen in einem Satz, in Stücken [Text, fett]. */
export function nebensatz(d, kennzahl) {
  const teile = [];
  const halte = wert(d, "halte") ?? d?.halte;
  const mit = wert(d, "echtzeitanteil");
  if (kennzahl !== "halte" && halte != null) {
    teile.push([gross(halte), true], [" Halte"]);
    if (mit != null && kennzahl !== "echtzeitanteil") teile.push([", für "], [prozent(mit, 1), true], [" davon gab es Echtzeit"]);
    teile.push(["."]);
  }
  const mittel = wert(d, "mittel");
  if (kennzahl !== "mittel" && mittel != null) teile.push([" Im Mittel "], [`${zahl(mittel, 1)} Minuten`, true], [" Verspätung."]);
  const ausfall = wert(d, "ausfall");
  if (kennzahl !== "ausfall" && ausfall != null && ausfall >= 0.1) teile.push([" "], [prozent(ausfall, 1), true], [" der Halte fielen aus."]);
  return teile;
}

// Rahmen um Deutschland: Halte im Ausland (Basel, Amsterdam, Wien) lägen neben der Karte
const IN_DEUTSCHLAND = (b) => b.lon >= 5.8 && b.lon <= 15.1 && b.lat >= 47.2 && b.lat <= 55.1;

/** So viele Bahnhöfe zeigt die Karte, die mit den meisten Halten zuerst. */
export const KARTE_ANZAHL = 80;

/**
 * Die Bahnhöfe von /erkunden/karte für die Deutschlandkarte; die zehn größten tragen ihren Namen. Trägt ein Name
 * mehrere Stationen (etwa zweimal „Pasing“), bleibt die mit den meisten Halten; ein Klick wählt ohnehin den Namen.
 */
export function kartenOrte(antwort, anzahl = KARTE_ANZAHL) {
  const gesehen = new Set();
  return (antwort?.bahnhoefe ?? [])
    .filter((b) => b.kennzahl != null && Number.isFinite(b.lat) && Number.isFinite(b.lon) && IN_DEUTSCHLAND(b))
    .sort((a, b) => b.halte - a.halte)
    .filter((b) => !gesehen.has(b.name) && gesehen.add(b.name))
    .slice(0, anzahl)
    .map((b, i) => ({ name: b.name, lon: b.lon, lat: b.lat, anteil: b.kennzahl, gewicht: i < 10 ? 3 : i < 25 ? 2 : 1, rang: b.halte }));
}

/**
 * Ob die Gleiswechsel zur Auswahl passen: /muster/gleiswechsel kennt als Bedingung nur einen einzelnen Bahnhof.
 * Mit anderen Bedingungen gälte die Zahl für alle Züge und täuschte.
 */
export const gleisPasst = (bedingungen) =>
  bedingungen.length === 0 || (bedingungen.length === 1 && bedingungen[0].dimension === "bahnhof" && bedingungen[0].operator === "ist" && bedingungen[0].werte.length === 1);

/** Der Satz zu den Gleiswechseln; "" ohne Daten. bahnhof: der eine gewählte Bahnhof oder "". */
export function gleisSatz(g, bahnhof = "") {
  if (!g?.gefunden || !g.halte) return "";
  const wo = bahnhof ? ` in ${bahnhof}` : "";
  const schlimmster = !bahnhof && g.bahnhoefe?.length ? g.bahnhoefe.reduce((a, b) => (b.prozent > a.prozent ? b : a)) : null;
  return `${prozent(g.prozent, 1)} der Züge${wo} hielten an einem anderen Gleis als geplant` +
    (schlimmster ? `, am häufigsten in ${schlimmster.bahnhof} mit ${prozent(schlimmster.prozent, 0)}` : "") + ".";
}
