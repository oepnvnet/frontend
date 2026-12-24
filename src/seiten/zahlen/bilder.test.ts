// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/svelte";
import Prognosen from "./Prognosen.svelte";
import Stunden from "./Stunden.svelte";
import Wetter from "./Wetter.svelte";
import Wochentage from "./Wochentage.svelte";

afterEach(cleanup);

const P = String.fromCharCode(160) + "%";

describe("Zahlen-Bilder: einheitliche Skala und klare Legenden", () => {
  it("Wochentage, Stunden und Wetter teilen die Prozentskala 60 bis 100 % und nennen den Ausschnitt", () => {
    const spalten = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"].map((kurz) => ({
      kurz, name: kurz, adverb: kurz, mittel: 91, tage: [{ tag: "2026-12-15", anteil: 91, mit: 1000 }],
    }));
    const wt = render(Wochentage, { spalten, beste: 6 }).container;
    expect(wt.textContent).toContain(`100${P}`);
    expect(wt.textContent).toContain(`60${P}`);
    expect(wt.textContent).toContain(`Ausschnitt ab 60${P}`);

    const st = render(Stunden, {
      liste: [
        { name: "Montag bis Donnerstag", werte: [{ stunde: 8, anteil: 88, halte: 1000 }, { stunde: 16, anteil: 83, halte: 1000 }] },
        { name: "Freitag", werte: [{ stunde: 8, anteil: 89, halte: 1000 }, { stunde: 13, anteil: 84, halte: 1000 }] },
        { name: "Wochenende", werte: [{ stunde: 8, anteil: 95, halte: 1000 }, { stunde: 16, anteil: 94, halte: 1000 }] },
      ],
    }).container;
    expect(st.textContent).toContain(`100${P}`);
    expect(st.textContent).toContain(`Ausschnitt ab 60${P}`);

    const we = render(Wetter, {
      reihen: [
        { wert: "keine Warnung", name: "ohne Warnung", anteil: 91.5, halte: 1, basis: true, filter: "keine Warnung" },
        { wert: "Severe", name: "Unwetterwarnung", anteil: 87, halte: 1, basis: false, filter: "Unwetterwarnung" },
      ],
      basis: 91.5,
    }).container;
    expect(we.textContent).toContain(`100${P}`);
    expect(we.textContent).toContain(`Ausschnitt ab 60${P}`);
  });

  it("Prognosen nennt alle drei Teile in der Legende und zeigt die 0-bis-100-%-Achse", () => {
    const { container } = render(Prognosen, {
      reihen: [{ vor: 30, genau1: 53, bis3: 27, mehr: 20 }, { vor: 5, genau1: 62, bis3: 27, mehr: 11 }],
    });
    const namen = [...container.querySelectorAll<HTMLElement>(".namen span")].map((s) => s.textContent.trim());
    expect(namen).toEqual(["auf 1 Minute genau", "1 bis 3 Minuten daneben", "mehr als 3 Minuten"]);
    expect([...container.querySelectorAll<HTMLElement>(".achse span")].map((s) => s.textContent)).toEqual([`0${P}`, `100${P}`]);
  });
});
