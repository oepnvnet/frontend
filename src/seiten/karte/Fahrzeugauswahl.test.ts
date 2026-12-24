// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/svelte";
import Fahrzeugauswahl from "./Fahrzeugauswahl.svelte";
import { teilweise } from "../../lib/testhilfe.ts";
import type { Kartenfahrzeug } from "../../lib/antworten.ts";

afterEach(cleanup);

it("zeigt jedes Fahrzeug an der Stelle mit seinem Namen und wählt das angetippte", async () => {
  const fahrzeuge: Kartenfahrzeug[] = teilweise([
    { id: "b", linie: "S11", nummer: "33135", art: "S-Bahn", klasse: "sbahn", ziel: "Bergisch Gladbach", echtzeit: true, verspaetung: 240 },
    { id: "a", linie: "ICE 91", nummer: "229", art: "ICE", klasse: "zug", ziel: "Wien Hbf", echtzeit: false, verspaetung: null },
  ]);
  const onwahl = vi.fn();
  render(Fahrzeugauswahl, { fahrzeuge, onwahl, onschliessen: () => {} });
  expect(screen.getByRole("heading").textContent).toBe("2 Fahrzeuge an dieser Stelle");
  expect(screen.getAllByRole("listitem").map((l) => l.textContent.replace(/\s+/g, " ").trim())).toEqual(["ICE 229 nach Wien Hbf nach Fahrplan", "S11 nach Bergisch Gladbach 4 Minuten später"]);
  await fireEvent.click(screen.getByRole("button", { name: /ICE 229/ }));
  expect(onwahl).toHaveBeenCalledWith(fahrzeuge[1]);
});
