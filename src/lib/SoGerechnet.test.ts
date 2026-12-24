// @vitest-environment jsdom
import { afterEach, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/svelte";
import { createRawSnippet } from "svelte";
import SoGerechnet from "./SoGerechnet.svelte";

afterEach(cleanup);

it("ist zu, bis jemand „So wurde gerechnet“ öffnet", () => {
  const children = createRawSnippet(() => ({ render: () => "<p>Toleranz 5 Minuten.</p>" }));
  const { container } = render(SoGerechnet, { children });
  const d = container.querySelector("details");
  expect(d!.open).toBe(false);
  expect(screen.getByText("So wurde gerechnet").closest("summary")).toBeTruthy();
  expect(d!.textContent).toContain("Toleranz 5 Minuten.");
});
