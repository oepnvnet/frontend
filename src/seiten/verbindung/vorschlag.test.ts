// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/svelte";
import Frage from "./Frage.svelte";

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

it("schlägt Halte zu Von vor, nimmt den gewählten und die Meldung am Feld weg", async () => {
  vi.stubGlobal("fetch", async () => new Response(JSON.stringify({ werte: [{ wert: "Köln Hbf", halte: 9 }] })));
  render(Frage, { props: { frage: { von: "", nach: "", tage: "werktag", vonH: 6, bisH: 9 } } });
  await fireEvent.click(screen.getByRole("button", { name: "Prüfen" }));
  const von = screen.getByRole<HTMLInputElement>("combobox", { name: "Von" });
  await fireEvent.input(von, { target: { value: "köln" } });
  expect(von.getAttribute("aria-invalid")).toBeNull();
  await fireEvent.click(await screen.findByRole("option", { name: "Köln Hbf" }));
  expect(von.value).toBe("Köln Hbf");
});
