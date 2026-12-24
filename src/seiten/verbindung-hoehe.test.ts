// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/svelte";
import { flushSync } from "svelte";
import Verbindung from "./Verbindung.svelte";
import { vergiss } from "../lib/daten.ts";
import { geh } from "../lib/weg.svelte.ts";

beforeEach(() => { vi.stubGlobal("scrollTo", () => {}); vergiss(); });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

it("hält die Seite einen Bildschirm hoch, solange die Strecke fährt", async () => {
  vi.stubGlobal("fetch", () => new Promise(() => {}));
  geh("/verbindung?von=A&nach=B");
  render(Verbindung);
  flushSync();
  await new Promise((r) => setTimeout(r, 20));
  expect(document.querySelector<HTMLElement>('[role="progressbar"]')).not.toBeNull();
  expect(document.querySelector<HTMLElement>(".reise")!.classList.contains("unterwegs")).toBe(true);
});
