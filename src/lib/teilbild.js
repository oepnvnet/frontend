// Was das Teilen zeigt: das Vorschaubild der Ansicht, wie es Netzwerke und Messenger sehen (dieselbe Regel wie
// %%BILD%% beim Server, internal/oberflaeche/meta.go), und auf Wunsch einen eigenen Text darauf.
//
// Eigener Text: die geteilte Adresse trägt ihn als text=…, der Server setzt ihn als Zitat ins Bild. Das Feld dafür
// erscheint erst, wenn das Verzeichnis `ansicht.vorschau_text` meldet (Bedarf an den Server in state.md).

import { pfad } from "./weg.svelte.js";

const TAG = /^\d{4}-\d{2}-\d{2}$/;

/** Das Vorschaubild einer Ansicht ({ seite, teile, frage }), mit text, wenn es einen gibt. */
export function vorschauAdresse({ seite, teile = [], frage = {} }, text = "") {
  const q = new URLSearchParams();
  const tag = TAG.test(frage.tag ?? "") ? frage.tag : "";
  let weg = "/vorschau.png";
  if (seite === "ort" && teile[0]) weg = `/vorschau/ort/${encodeURIComponent(teile[0])}.png`;
  if ((seite === "ueberblick" || seite === "ort") && tag) q.set("tag", tag);
  if (text.trim()) q.set("text", text.trim());
  return q.size ? `${weg}?${q}` : weg;
}

/** Die Adresse zum Teilen: die saubere Adresse der Ansicht, mit eigenem Text als text=…. */
export function teilAdresse({ seite, teile = [], frage = {} }, text = "", ursprung = "") {
  const adresse = pfad(seite, ...teile, { ...frage, text: "" });
  if (!text.trim()) return ursprung + adresse;
  return ursprung + adresse + (adresse.includes("?") ? "&" : "?") + new URLSearchParams({ text: text.trim() });
}
