// Sucht beim Server nach Halten, Orten, Linien und Zügen zugleich (POST /editor/werte je Art) und meldet jede Gruppe,
// sobald sie da ist: Halte kommen in Zehntelsekunden, Züge brauchen Sekunden. Kopf, Auswahl und Ortssuche nehmen ihn.

import { hole } from "./daten.ts";
import { mitUmlauten } from "./ortssuche.ts";
import type { Wert } from "./antworten.ts";
import type { Suchgruppe, Sucheintrag } from "@oepnvnet/style";

/**
 * Eine Gruppe der Suche. dimension: die Art beim Server, name: die Überschrift, je: höchstens so viele Treffer. umlaute:
 * „koeln“ findet auch „Köln“.
 */
export interface Suchart<E> { dimension: string; name: string; je: number; umlaute?: boolean; eintrag: (w: Wert, alle: Wert[]) => E }

/** So lange wartet die Suche nach dem letzten Buchstaben, und so lange, bis sie sagt, was noch lädt (Millisekunden). */
export const RUHE = 250, LAEDT_NACH = 500;

interface Lauf<E extends Sucheintrag> {
  arten: Suchart<E>[];
  /** Der Zeitraum und die Bedingungen, in denen gesucht wird; gelesen, wenn die Suche losgeht. */
  frage: () => object;
  /** gruppen: was da ist, noch lädt oder fehlt; hinweis: ein Satz, wenn nichts passt oder nichts lädt. */
  melde: (gruppen: Suchgruppe<E>[], hinweis: string) => void;
}

/**
 * Baut eine Suche: suche(text) bei jeder Eingabe. Eine neue Eingabe bricht die Anfragen der alten ab. Unter zwei
 * Buchstaben bleibt die Liste leer.
 */
export function baueSuche<E extends Sucheintrag>({ arten, frage, melde }: Lauf<E>) {
  let uhr: ReturnType<typeof setTimeout>, laufend: AbortController | undefined;

  function los(text: string) {
    const steuerung = (laufend = new AbortController());
    const stand = arten.map((): Wert[] | "laedt" | "fehlt" => "laedt");
    let langsam = false, satz = "";
    const zeige = () => {
      if (steuerung.signal.aborted) return;
      const offen = stand.includes("laedt");
      // Solange noch nichts da ist, bleibt stehen, was da war: so flackert die Liste nicht bei jedem Buchstaben
      if (offen && !langsam && stand.every((s) => s === "laedt")) return;
      const alleFehlen = stand.every((s) => s === "fehlt");
      const gruppen = alleFehlen ? [] : arten.flatMap((a, i): Suchgruppe<E>[] => {
        const s = stand[i];
        if (s === "laedt") return langsam ? [{ name: a.name, eintraege: [], hinweis: "Sucht noch …" }] : [];
        if (s === "fehlt") return [{ name: a.name, eintraege: [], hinweis: `${a.name} lassen sich gerade nicht suchen.` }];
        return s.length ? [{ name: a.name, eintraege: s.slice(0, a.je).map((w) => a.eintrag(w, s)) }] : [];
      });
      melde(gruppen, alleFehlen ? satz : offen || gruppen.length ? "" : `Nichts gefunden zu „${text}“. Schreib es anders oder gib weniger Buchstaben ein.`);
    };
    const geduld = setTimeout(() => { langsam = true; zeige(); }, LAEDT_NACH);
    steuerung.signal.addEventListener("abort", () => clearTimeout(geduld));
    arten.forEach(({ dimension, umlaute }, i) => {
      const frag = (suche: string) => hole("/editor/werte", { dimension, suche, frage: frage() }, { signal: steuerung.signal }).then((d) => d.werte ?? []);
      const anders = umlaute ? mitUmlauten(text) : text;
      const treffer = anders === text ? frag(text)
        : Promise.all([frag(anders), frag(text)]).then(([a, b]) => [...a, ...b.filter((w) => !a.some((x) => x.wert === w.wert))]);
      treffer.then(
        (werte) => { stand[i] = werte; },
        (e: Error) => { stand[i] = "fehlt"; satz ||= e.message; },
      ).then(() => { if (!stand.includes("laedt")) clearTimeout(geduld); zeige(); });
    });
  }

  return (eingabe: string) => {
    clearTimeout(uhr);
    laufend?.abort();
    const text = eingabe.trim();
    if (text.length < 2) return melde([], "");
    uhr = setTimeout(() => los(text), RUHE);
  };
}
