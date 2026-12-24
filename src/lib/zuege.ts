// Wie ein Zug heißt, so wie es an der Anzeige und auf der Fahrkarte steht. Der Server nennt Fernzüge nach ihrer Linie
// („ICE 91“) und gibt die Zugnummer dazu („229“); für Fahrgäste ist das der ICE 229.

const FERN = /^(ICE|IC|EC|ECE|RJ|RJX|NJ|EN|ES|FLX|TGV|THA|EST|WB|HBX|D)(?:\s*\d+)?$/;
// Der Eurostar trägt im Fahrplan noch das Kürzel des Thalys
const NAMEN: Partial<Record<string, string>> = { THA: "Eurostar", EST: "Eurostar" };

/** Die Art eines Fernzugs aus seiner Linie („ICE 91“ → „ICE“); null bei allen anderen. */
export function fernzug(linie: string | null | undefined) {
  const m = FERN.exec(String(linie ?? "").trim());
  return m ? NAMEN[m[1]] ?? m[1] : null;
}

/** Der Name einer Fahrt: „ICE 229“; ohne Nummer nur „ICE“, nie die Nummer der Linie. Andere heißen wie ihre Linie: „RE5“. */
export function zugTitel(linie: string | null | undefined, nummer?: string | null) {
  const art = fernzug(linie);
  return art ? [art, nummer].filter(Boolean).join(" ") : String(linie ?? "").trim();
}

/** Ein Wert der Dimension zugnummer (Linie und Nummer), wie man ihn sagt: „ICE 91 229“ → „ICE 229“, „S19 32005“ bleibt. */
export function zugGesagt(wert: string) {
  const i = wert.lastIndexOf(" ");
  return i > 0 && /\s\d+$/.test(wert.slice(0, i)) && fernzug(wert.slice(0, i)) ? zugTitel(wert.slice(0, i), wert.slice(i + 1)) : wert;
}

/** Der Name eines Zugs aus einer Liste des Servers; der Server nennt ihn, wenn er anders heißt als sein Wert. */
export const zugAusListe = (w: { wert: string; anzeige?: string }) => w.anzeige || zugGesagt(w.wert);

/** Eine Linie des Fernverkehrs als Linie: „ICE 91“ → „ICE-Linie 91“, damit sie niemand für einen Zug hält. */
export const linieGenannt = (linie: string) => (fernzug(linie) && /\d$/.test(linie) ? `${fernzug(linie)}-Linie ${/\d+$/.exec(linie)![0]}` : linie);
