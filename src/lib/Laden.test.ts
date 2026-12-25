// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/svelte";
import { createRawSnippet, flushSync } from "svelte";
import Laden from "./Laden.svelte";
import { holeEinmal } from "./daten.ts";
import { ladend } from "./ladend.svelte.ts";

afterEach(cleanup);

it("zählt in ladend, solange die ersten Daten fehlen, und danach nicht mehr", async () => {
  let fertig: (wert: unknown) => void;
  const frage = () => new Promise((r) => (fertig = r));
  const children = createRawSnippet<[unknown]>((d) => ({ render: () => `<p>${d()}</p>` }));
  const vorher = ladend.n;
  render(Laden, { frage, children });
  flushSync();
  expect(ladend.n).toBe(vorher + 1);
  fertig!("da");
  await new Promise((r) => setTimeout(r, 0));
  expect(ladend.n).toBe(vorher);
});

it("zählt nicht weiter, wenn ein Teil vor seinen Daten verschwindet", () => {
  const vorher = ladend.n;
  const { unmount } = render(Laden, { frage: () => new Promise(() => {}), children: createRawSnippet(() => ({ render: () => "<p></p>" })) });
  flushSync();
  expect(ladend.n).toBe(vorher + 1);
  unmount();
  expect(ladend.n).toBe(vorher);
});

it("fragt nur einmal, auch wenn die Daten ankommen", async () => {
  let n = 0;
  const frage = async () => { n++; return "da"; };
  render(Laden, { frage, children: createRawSnippet<[unknown]>((d) => ({ render: () => `<p>${d()}</p>` })) });
  await new Promise((r) => setTimeout(r, 20));
  flushSync();
  await new Promise((r) => setTimeout(r, 20));
  expect(n).toBe(1);
});

it("meldet in ladend.neu, solange etwas Neues das Bisherige ersetzt und es dauert", async () => {
  let gib: (wert: string) => void = () => {};
  const frage = (sofort: boolean) => () => (sofort ? "alt" : new Promise<string>((r) => (gib = r)));
  const children = createRawSnippet<[unknown]>((d) => ({ render: () => `<p>${d()}</p>` }));
  const { rerender, container } = render(Laden, { frage: frage(true), children });
  await new Promise((r) => setTimeout(r, 0));
  await rerender({ frage: frage(false), children });
  expect(ladend.neu).toBe(0);
  await new Promise((r) => setTimeout(r, 350));
  expect(container.textContent).toContain("alt");
  expect(ladend.neu).toBe(1);
  gib("neu");
  await new Promise((r) => setTimeout(r, 0));
  expect(ladend.neu).toBe(0);
});

it("bricht die Frage ab, wenn der Teil verschwindet; dieselbe Frage fragt danach neu", async () => {
  const signale: AbortSignal[] = [];
  vi.stubGlobal("fetch", (_: string, { signal }: { signal: AbortSignal }) => {
    signale.push(signal);
    return new Promise((_, nein) => signal.addEventListener("abort", () => nein(new DOMException("weg", "AbortError"))));
  });
  const teil = { frage: (signal: AbortSignal) => holeEinmal("/start/live", undefined, { signal }), children: createRawSnippet(() => ({ render: () => "<p></p>" })) };
  const { unmount } = render(Laden, teil);
  flushSync();
  unmount();
  expect(signale[0].aborted).toBe(true);
  // Sofort danach, noch bevor der Abbruch durch ist
  render(Laden, teil);
  flushSync();
  expect(signale).toHaveLength(2);
  expect(signale[1].aborted).toBe(false);
  vi.unstubAllGlobals();
});

it("erscheint erst, wenn der Teil darüber steht, und hält seinen Platz schon vorher frei", async () => {
  const inhalt = createRawSnippet<[unknown]>((d) => ({ render: () => `<p>${d()}</p>` }));
  const platz = createRawSnippet(() => ({ render: () => "<p>Platz</p>" }));
  const { container, rerender } = render(Laden, { frage: () => "unten", wartet: true, platz, children: inhalt });
  await new Promise((r) => setTimeout(r, 0));
  flushSync();
  expect(container.textContent!.trim()).toBe("Platz");
  expect(container.querySelector("[aria-hidden=true][inert]")?.textContent).toBe("Platz");
  await rerender({ wartet: false });
  expect(container.textContent!.trim()).toBe("unten");
  // Einmal da, verschwindet er nicht wieder, wenn der Teil darüber noch einmal lädt
  await rerender({ wartet: true });
  expect(container.textContent!.trim()).toBe("unten");
});
