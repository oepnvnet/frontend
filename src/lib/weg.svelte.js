// Wo die Seite steht: aus der Adresse gelesen, bei jedem Wechsel dorthin geschrieben.
//   /                 Überblick
//   /ort/Köln Hbf     ein Ort
//   /verbindung       Reise
//   /zahlen           Zahlen
// Was gewählt ist (Tag, Von, Nach …), steht hinter dem Fragezeichen.

const SEITEN = { "": "ueberblick", ort: "ort", verbindung: "verbindung", zahlen: "zahlen" };

export function lies(adresse) {
  const u = new URL(adresse, "http://x");
  const teile = u.pathname.split("/").filter(Boolean).map((t) => { try { return decodeURIComponent(t); } catch { return t; } });
  const seite = SEITEN[teile[0] ?? ""];
  if (!seite || (seite === "ort" ? teile.length !== 2 : teile.length > 1)) return { seite: "fehlt", teile: [], frage: {} };
  return { seite, teile: teile.slice(1), frage: Object.fromEntries(u.searchParams) };
}

/** Baut eine Adresse: pfad("ort", "Köln Hbf", { tag: "2026-12-16" }) → "/ort/K%C3%B6ln%20Hbf?tag=2026-12-16". */
export function pfad(seite, ...rest) {
  const frage = typeof rest.at(-1) === "object" && rest.at(-1) !== null ? rest.pop() : {};
  const kopf = Object.keys(SEITEN).find((k) => SEITEN[k] === seite) ?? "";
  const weg = "/" + [kopf, ...rest].filter((t) => t !== "").map(encodeURIComponent).join("/");
  const q = new URLSearchParams(Object.entries(frage).filter(([, w]) => w != null && w !== ""));
  return q.size ? `${weg}?${q}` : weg;
}

const ort = typeof location === "undefined" ? "/" : location.pathname + location.search;

/** Der aktuelle Stand: { seite, teile, frage }. In Bausteinen lesbar, ändert sich mit `geh`. */
export const weg = $state(lies(ort));

/** Wechselt die Seite ohne Neuladen. `ersetzen`: kein neuer Eintrag im Verlauf, etwa beim Tippen in ein Feld. */
export function geh(adresse, { ersetzen = false } = {}) {
  const neu = lies(adresse);
  const andereSeite = neu.seite !== weg.seite || neu.teile.join("/") !== weg.teile.join("/");
  history[ersetzen ? "replaceState" : "pushState"](null, "", adresse);
  Object.assign(weg, neu);
  if (andereSeite && !ersetzen) scrollTo(0, 0);
}

/** Setzt einzelne Werte hinter dem Fragezeichen und lässt die Seite stehen. Leere Werte fallen heraus. */
export function setze(werte, { ersetzen = true } = {}) {
  geh(pfad(weg.seite, ...weg.teile, { ...weg.frage, ...werte }), { ersetzen });
}

/** Einmal beim Start: Zurück und Vor des Browsers, und Klicks auf Verweise innerhalb der Seite. */
export function starte() {
  addEventListener("popstate", () => Object.assign(weg, lies(location.pathname + location.search)));
  addEventListener("click", (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest?.("a[href]");
    if (!a || a.target || a.hasAttribute("download") || a.origin !== location.origin) return;
    if (lies(a.pathname).seite === "fehlt") return; // führt aus der Anwendung heraus, etwa /teilen/…
    e.preventDefault();
    geh(a.pathname + a.search);
  });
}
