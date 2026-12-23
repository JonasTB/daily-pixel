import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { startLoop, STILL_TIME } from "./loop";

let queue: Map<number, FrameRequestCallback>;
let now: number;
let hidden: boolean;
let reduced: boolean;
let motionListeners: Set<() => void>;
let stop = () => {};

const run = (frames: number, step = 1000 / 60) => {
  for (let i = 0; i < frames; i++) {
    now += step;
    const callbacks = [...queue.values()];
    queue.clear();
    callbacks.forEach((callback) => callback(now));
  }
};
const setHidden = (value: boolean) => {
  hidden = value;
  document.dispatchEvent(new Event("visibilitychange"));
};
const setReduced = (value: boolean) => {
  reduced = value;
  motionListeners.forEach((listener) => listener());
};
const start = () => {
  const draw = vi.fn();
  const loop = startLoop(draw);
  stop = loop.stop;
  return { draw, loop };
};

beforeEach(() => {
  queue = new Map();
  now = 0;
  hidden = false;
  reduced = false;
  motionListeners = new Set();
  let id = 0;
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => (queue.set(++id, callback), id));
  vi.stubGlobal("cancelAnimationFrame", (request: number) => queue.delete(request));
  vi.spyOn(performance, "now").mockImplementation(() => now);
  vi.spyOn(document, "hidden", "get").mockImplementation(() => hidden);
  vi.spyOn(window, "matchMedia").mockReturnValue({
    get matches() {
      return reduced;
    },
    addEventListener: (_: string, listener: () => void) => motionListeners.add(listener),
    removeEventListener: (_: string, listener: () => void) => motionListeners.delete(listener),
  } as unknown as MediaQueryList);
});

afterEach(() => {
  stop();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("animation loop", () => {
  it.each([60, 120])("draws at most 30 times per second on a %i Hz screen", (rate) => {
    const { draw } = start();
    run(rate, 1000 / rate);
    expect(draw.mock.calls.length).toBeGreaterThanOrEqual(28);
    expect(draw.mock.calls.length).toBeLessThanOrEqual(30);
  });

  it("pauses while the tab is hidden and resumes without a time jump", () => {
    const { draw } = start();
    run(10);
    const [before] = draw.mock.lastCall!;
    draw.mockClear();
    setHidden(true);
    expect(queue.size).toBe(0);
    run(100);
    expect(draw).not.toHaveBeenCalled();

    setHidden(false);
    run(4);
    expect(draw).toHaveBeenCalled();
    expect(draw.mock.calls[0]![0] - before).toBeLessThan(0.11);
  });

  it("moves the scene clock at most 100 ms per frame when frames are slow", () => {
    const { draw } = start();
    run(4, 500);
    const times = draw.mock.calls.map(([seconds]) => seconds as number);
    expect(times).toHaveLength(4);
    times.forEach((time, i) => expect(time).toBeCloseTo(STILL_TIME + (i + 1) * 0.1));
  });

  it("draws one still frame under reduced motion and again only when asked", () => {
    reduced = true;
    const { draw, loop } = start();
    run(60);
    expect(draw.mock.calls).toEqual([[STILL_TIME, true]]);
    loop.refresh();
    expect(draw).toHaveBeenCalledTimes(2);
    expect(queue.size).toBe(0);
  });

  it("follows the reduced motion preference while running", () => {
    const { draw } = start();
    run(10);
    setReduced(true);
    expect(draw).toHaveBeenLastCalledWith(STILL_TIME, true);
    draw.mockClear();
    run(60);
    expect(draw).not.toHaveBeenCalled();
    setReduced(false);
    run(10);
    expect(draw).toHaveBeenCalled();
  });

  it("cleans up on stop", () => {
    const { draw, loop } = start();
    loop.stop();
    run(10);
    setHidden(false);
    expect(draw).not.toHaveBeenCalled();
    expect(motionListeners.size).toBe(0);
  });
});
