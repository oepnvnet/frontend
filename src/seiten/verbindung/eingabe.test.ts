// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/svelte";
import Frage from "./Frage.svelte";
import type { Reisefrage } from "./frage.ts";

afterEach(cleanup);

const FRAGE: Reisefrage = { von: "", nach: "", tage: "werktag", vonH: 6, bisH: 9 };

it("zeigt keine Meldung, bevor jemand prüft, und dann am leeren Feld", async () => {
  const onfrage = vi.fn();
  render(Frage, { props: { frage: FRAGE, onfrage } });
  expect(screen.queryByText(/eintragen/)).toBeNull();
  await fireEvent.click(screen.getByRole("button", { name: "Prüfen" }));
  expect(screen.getByText("Trag ein, wo du losfährst, etwa Köln Hbf.")).toBeTruthy();
  expect(screen.getByText("Trag dein Ziel ein, etwa Koblenz Hbf.")).toBeTruthy();
  expect(onfrage).not.toHaveBeenCalled();
  // Die Meldung hängt am Feld: es ist als falsch markiert und nennt sie
  const von = screen.getByRole("combobox", { name: "Von" });
  expect(von.getAttribute("aria-invalid")).toBe("true");
});

it("fragt mit dem Zeitfenster aus der Adresse", async () => {
  const onfrage = vi.fn();
  render(Frage, { props: { frage: { ...FRAGE, von: "Köln Hbf", nach: "Koblenz Hbf", vonH: 16, bisH: 19 }, onfrage } });
  await fireEvent.click(screen.getByRole("button", { name: "Prüfen" }));
  expect(onfrage).toHaveBeenCalledWith({ von: "Köln Hbf", nach: "Koblenz Hbf", tage: "werktag", vonH: 16, bisH: 19 });
});
