import { readFileSync } from "node:fs";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { App } from "../App";
import { answer } from "../weather/fixture";

beforeEach(() => {
  // 2h in Fortaleza: few hours of tomorrow in the timeline.
  vi.useFakeTimers({ now: Date.parse("2026-12-24T05:00:00Z"), toFake: ["Date", "setTimeout", "clearTimeout"] });
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
  vi.stubGlobal("fetch", async () => Response.json(answer(Date.now())));
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  document.head.replaceChildren();
  document.body.replaceChildren();
  localStorage.clear();
});

it("keeps the width of the date next to a short tomorrow", async () => {
  const style = document.head.appendChild(document.createElement("style"));
  style.textContent = readFileSync("src/styles.css", "utf8");
  const root = createRoot(document.body.appendChild(document.createElement("div")));
  await act(async () => root.render(<App />));

  const label = document.querySelector(".tomorrow.narrow")!;
  expect(label.textContent).toBe("Amanhã 25/12");
  // The label shares the line by hours. The date inside it does not: with basis 0 it has no width and is cut off.
  expect(getComputedStyle(label).flexBasis).toMatch(/^0/);
  expect(getComputedStyle(label.querySelector(".day-date")!).flexBasis).not.toMatch(/^0/);
  await act(async () => root.unmount());
});
