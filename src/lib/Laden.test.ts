import { afterEach, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/svelte";
import { createRawSnippet, flushSync } from "svelte";
import Laden from "./Laden.svelte";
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
