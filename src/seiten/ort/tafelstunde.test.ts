// @vitest-environment jsdom
import { afterEach, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/svelte";
import Tafel from "./Tafel.svelte";
import type { Holen } from "../../lib/daten.ts";

afterEach(cleanup);

it("hält keinen Platz für acht Fahrten frei, wenn in keiner Stunde etwas fährt", async () => {
  const lies = async () => ({ zeilen: [] });
  const { container, findByText } = render(Tafel, { ort: "Köln Neumarkt", stunden: [{ tag: "2026-12-16", stunde: 9 }], art: "ab", verkehr: "zuege", lies: lies as unknown as Holen });
  await findByText("In dieser Stunde fuhr hier nichts ab.");
  expect(container.querySelector<HTMLElement>(".inhalt")!.classList.contains("leer")).toBe(true);
});


it("hält den Platz einer leeren Stunde, wenn andere Stunden Fahrten haben, damit beim Wechsel nichts springt", async () => {
  const z = { soll: "2026-12-16T10:05:00+01:00", linie: "S19", richtung: "Düren", nummer: "1", gleis: "11", verspaetung_min: 0 };
  const lies = async (a: string) => ({ zeilen: a.includes("10%3A00") ? [z] : [] });
  const { container, findByText } = render(Tafel, { ort: "Köln Hbf", stunden: [{ tag: "2026-12-16", stunde: 9 }, { tag: "2026-12-16", stunde: 10 }], art: "ab", verkehr: "zuege", lies: lies as unknown as Holen });
  await findByText("In dieser Stunde fuhr hier nichts ab.");
  expect([...container.querySelectorAll<HTMLElement>(".inhalt")].map((e) => e.classList.contains("leer"))).toEqual([false, false]);
});

it("ist so hoch wie ihre Fahrten, nicht wie acht", async () => {
  const z = (m: string) => ({ soll: `2026-12-16T09:${m}:00+01:00`, linie: "S19", richtung: "Düren", nummer: m, gleis: "11", verspaetung_min: 0 });
  const lies = async () => ({ zeilen: [z("00"), z("05"), { ...z("10"), soll: "2026-12-16T10:10:00+01:00" }] });
  const { container, findAllByText } = render(Tafel, { ort: "Köln Hbf", stunden: [{ tag: "2026-12-16", stunde: 9 }], art: "ab", verkehr: "zuege", lies: lies as unknown as Holen });
  await findAllByText("Düren");
  expect(container.querySelector<HTMLElement>(".inhalt")!.style.getPropertyValue("--reihen")).toBe("2");
});
