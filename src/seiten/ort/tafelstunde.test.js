import { afterEach, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/svelte";
import Tafel from "./Tafel.svelte";

afterEach(cleanup);

it("hält für eine Stunde ohne Fahrt keinen Platz für acht Fahrten frei", async () => {
  const lies = async () => ({ zeilen: [] });
  const { container, findByText } = render(Tafel, { ort: "Köln Neumarkt", stunden: [{ tag: "2026-12-16", stunde: 9 }], art: "ab", verkehr: "zuege", lies });
  await findByText("In dieser Stunde fuhr hier nichts ab.");
  expect(container.querySelector(".inhalt").classList.contains("leer")).toBe(true);
});

it("ist bei einer vollständigen Stunde mit wenigen Fahrten so hoch wie ihre Fahrten", async () => {
  const z = (m) => ({ soll: `2026-12-16T09:${m}:00+01:00`, linie: "S19", richtung: "Düren", nummer: m, gleis: "11", verspaetung_min: 0 });
  // Die Seite reicht über die Stunde hinaus: mehr kommt nicht, die Stunde ist fertig
  const lies = async () => ({ zeilen: [z("00"), z("01"), { ...z("05"), soll: "2026-12-16T10:05:00+01:00" }] });
  const { container, findByText } = render(Tafel, { ort: "Köln Hbf", stunden: [{ tag: "2026-12-16", stunde: 9 }], art: "ab", verkehr: "zuege", lies });
  await findByText("Düren", { selector: "b" }).catch(() => null);
  await new Promise((r) => setTimeout(r, 50));
  expect(container.querySelector(".inhalt").classList.contains("kurz")).toBe(true);
});
