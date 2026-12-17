import { afterEach, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/svelte";
import Tafel from "./Tafel.svelte";

afterEach(cleanup);

it("hält keinen Platz für acht Fahrten frei, wenn in keiner Stunde etwas fährt", async () => {
  const lies = async () => ({ zeilen: [] });
  const { container, findByText } = render(Tafel, { ort: "Köln Neumarkt", stunden: [{ tag: "2026-12-16", stunde: 9 }], art: "ab", verkehr: "zuege", lies });
  await findByText("In dieser Stunde fuhr hier nichts ab.");
  expect(container.querySelector(".inhalt").classList.contains("leer")).toBe(true);
});


it("hält den Platz einer leeren Stunde, wenn andere Stunden Fahrten haben, damit beim Wechsel nichts springt", async () => {
  const z = { soll: "2026-12-16T10:05:00+01:00", linie: "S19", richtung: "Düren", nummer: "1", gleis: "11", verspaetung_min: 0 };
  const lies = async (a) => ({ zeilen: a.includes("10%3A00") ? [z] : [] });
  const { container, findByText } = render(Tafel, { ort: "Köln Hbf", stunden: [{ tag: "2026-12-16", stunde: 9 }, { tag: "2026-12-16", stunde: 10 }], art: "ab", verkehr: "zuege", lies });
  await findByText("In dieser Stunde fuhr hier nichts ab.");
  expect([...container.querySelectorAll(".inhalt")].map((e) => e.classList.contains("leer"))).toEqual([false, false]);
});
