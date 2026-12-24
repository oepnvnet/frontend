// @vitest-environment jsdom
import { afterEach, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/svelte";
import Abfahrten from "./Abfahrten.svelte";
import { abfahrten } from "./abfahrten.ts";
import { KOELN } from "./beispiel.ts";

afterEach(cleanup);

const zeilen = abfahrten(KOELN);
const zeige = () => render(Abfahrten, { zeilen, tage: 13, tagesart: "werktag", beste: ["06:15 RB24", "06:32 RE5"], fahrtHref: (tag, ab) => `/verbindung?fahrt=${tag}T${ab}` });
const reihe = (c: HTMLElement) => [...c.querySelectorAll<HTMLElement>(".abfahrt .zeit")].map((z) => z.textContent.replace("Empfohlen: ", ""));

it("zeigt die verlässlichsten zuerst in Gruppen und auf Wunsch alle nach der Abfahrt ohne Gruppen", async () => {
  const { container } = zeige();
  expect([...container.querySelectorAll("h3")].map((h) => h.textContent)).toEqual(["Verlässlich: jedes Mal pünktlich", "Oft zu spät"]);
  expect(reihe(container)).toEqual(["06:32", "06:15", "06:01", "06:07", "06:53", "06:03"]);
  expect(container.querySelectorAll<HTMLElement>(".zeit.empfohlen")).toHaveLength(2);
  await fireEvent.click(screen.getByRole("radio", { name: "Nach Abfahrt" }));
  expect(reihe(container)).toEqual(["06:01", "06:03", "06:07", "06:15", "06:32", "06:53"]);
  expect(container.querySelectorAll("h3")).toHaveLength(0);
});

it("öffnet mit der ganzen Zeile den Tagestreifen dieser Abfahrt und schließt ihn wieder", async () => {
  const { container } = zeige();
  const knopf = screen.getByRole("button", { name: /^06:53 IC/ });
  expect(knopf.getAttribute("aria-expanded")).toBe("false");
  expect(container.querySelector<HTMLElement>(".tagestreifen")).toBeNull();
  await fireEvent.click(knopf);
  expect(knopf.getAttribute("aria-expanded")).toBe("true");
  const streifen = document.getElementById(knopf.getAttribute("aria-controls")!);
  expect(streifen).not.toBeNull();
  // 13 Tage: eine Reihe aus Marken, der letzte Tag steht darunter (16.12.: Abfahrtszeit 06:45 + 74 min, 11 später als geplant)
  expect(streifen!.querySelectorAll("button")).toHaveLength(13);
  expect(streifen!.querySelector<HTMLElement>(".gewaehlt")!.textContent).toContain("Mi 16.12.");
  expect(streifen!.querySelector<HTMLElement>(".gewaehlt")!.textContent).toContain("07:59");
  expect(streifen!.querySelector<HTMLElement>(".gewaehlt")!.textContent).toContain("+11 min");
  expect(streifen!.querySelector<HTMLElement>(".gewaehlt a")!.getAttribute("href")).toBe("/verbindung?fahrt=2026-12-16T06:53");
  // Eine andere Zeile öffnen schließt die erste
  await fireEvent.click(screen.getByRole("button", { name: /^Empfohlen: 06:32 RE5/ }));
  expect(knopf.getAttribute("aria-expanded")).toBe("false");
  expect(container.querySelectorAll<HTMLElement>(".tagestreifen")).toHaveLength(1);
  await fireEvent.click(screen.getByRole("button", { name: /^Empfohlen: 06:32 RE5/ }));
  expect(container.querySelector<HTMLElement>(".tagestreifen")).toBeNull();
});
