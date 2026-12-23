import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { SceneCanvas } from "./SceneCanvas";
import { LOOKS, type Look } from "./scene/looks";

const shown = vi.hoisted(() => [] as unknown[]);
vi.mock("./scene/render", () => ({
  createScene: () => ({ render: (_: unknown, look: unknown) => shown.push(look) }),
}));

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

/** Milliseconds between choosing another scenario and its final picture. */
async function transitionTime(framesPerSecond: number) {
  let now = 0;
  let frame: FrameRequestCallback = () => {};
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => ((frame = callback), 1));
  vi.stubGlobal("cancelAnimationFrame", () => {});
  vi.spyOn(performance, "now").mockImplementation(() => now);
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(390);
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(844);
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
    createImageData: () => ({ data: new Uint8ClampedArray() }),
    putImageData: () => {},
  } as unknown as CanvasRenderingContext2D);

  const root = createRoot(document.createElement("div"));
  const show = (look: Look) => act(async () => root.render(<SceneCanvas look={look} />));
  const step = () => frame((now += 1000 / framesPerSecond));
  shown.length = 0;
  await show(LOOKS.manha);
  while (!shown.length) step();
  await show(LOOKS.noite);
  const from = now;
  do step();
  while (shown.at(-1) !== LOOKS.noite && now - from < 60_000);
  await act(async () => root.unmount());
  return now - from;
}

it.each([30, 60, 120])("changes scenario in about one second on a %i Hz screen", async (rate) => {
  const time = await transitionTime(rate);
  expect(time).toBeGreaterThan(800);
  expect(time).toBeLessThan(1000);
});

it.each([2, 4, 10])("ends the change on the first frame after 0.9 s at %i frames per second", async (rate) => {
  const time = await transitionTime(rate);
  expect(time).toBeGreaterThanOrEqual(900);
  expect(time).toBeLessThan(900 + 1000 / rate);
});
