import { describe, expect, it } from "vitest";
import { SCENARIO_IDS } from "../day";
import { LOOKS, mix } from "./looks";
import { createScene } from "./render";

const WIDTH = 168;
const HEIGHT = 362;

const paint = (look = LOOKS.manha, seconds = 12, width = WIDTH, height = HEIGHT) => {
  const pixels = new Uint8ClampedArray(width * height * 4);
  createScene(width, height).render(pixels, look, seconds);
  return pixels;
};
const share = (a: Uint8ClampedArray, b: Uint8ClampedArray) => {
  let changed = 0;
  for (let i = 0; i < a.length; i += 4) {
    if (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2]) changed++;
  }
  return changed / (a.length / 4);
};

describe("scene renderer", () => {
  it.each(SCENARIO_IDS)("fills every pixel of %s, repeatably, and animates it", (id) => {
    const first = paint(LOOKS[id]);
    expect(first.every((value, i) => i % 4 !== 3 || value === 255)).toBe(true);
    expect(share(first, paint(LOOKS[id]))).toBe(0);
    expect(share(first, paint(LOOKS[id], 13))).toBeGreaterThan(0.02);
  });

  it("paints a clearly different picture for each scenario", () => {
    const pictures = SCENARIO_IDS.map((id) => paint(LOOKS[id]));
    pictures.forEach((a, i) => pictures.slice(i + 1).forEach((b) => expect(share(a, b)).toBeGreaterThan(0.5)));
  });

  it("moves clouds in the sky and waves in the sea", () => {
    const region = (pixels: Uint8ClampedArray, from: number, to: number) =>
      pixels.subarray(Math.round(HEIGHT * from) * WIDTH * 4, Math.round(HEIGHT * to) * WIDTH * 4);
    const before = paint(LOOKS.tarde, 12);
    const after = paint(LOOKS.tarde, 16);
    expect(share(region(before, 0, 0.4), region(after, 0, 0.4))).toBeGreaterThan(0);
    expect(share(region(before, 0.48, 0.55), region(after, 0.48, 0.55))).toBeGreaterThan(0.05);
  });

  it("draws rain, stars and lamps only from their own intensity", () => {
    for (const key of ["rain", "stars", "lamps"] as const) {
      const look = key === "rain" ? LOOKS.chuva : LOOKS.noite;
      expect(share(paint(look), paint({ ...look, [key]: 0 }))).toBeGreaterThan(0.001);
    }
    expect(SCENARIO_IDS.filter((id) => LOOKS[id].rain > 0)).toEqual(["chuva"]);
    expect(SCENARIO_IDS.filter((id) => LOOKS[id].moon > 0)).toEqual(["noite"]);
    expect(SCENARIO_IDS.filter((id) => LOOKS[id].sun > 0)).toEqual(["manha", "tarde", "por-do-sol"]);
  });

  it("shows bright ripples on the water in the rain", () => {
    // Falling drops alone never get this bright over the rainy sea.
    const bright = (look = LOOKS.chuva) => {
      const sea = paint(look).subarray(Math.round(HEIGHT * 0.5) * WIDTH * 4, Math.round(HEIGHT * 0.62) * WIDTH * 4);
      return sea.filter((red, i) => i % 4 === 0 && red > 185).length;
    };
    expect(bright() - bright({ ...LOOKS.chuva, rain: 0 })).toBeGreaterThan(20);
  });

  it("keeps the house in front of the sea", () => {
    // Without lamps or rain, the house front does not change over time.
    const row = Math.round(HEIGHT * 0.56) - 4;
    const from = (row * WIDTH + WIDTH / 2 + 21) * 4;
    const slice = (seconds: number) => paint(LOOKS.tarde, seconds).subarray(from, from + 30 * 4);
    expect(share(slice(12), slice(15))).toBe(0);
  });

  it("supports narrow and wide screens", () => {
    for (const [w, h] of [[160, 284], [844, 390], [688, 300]] as const) {
      expect(paint(LOOKS.chuva, 12, w, h).every((value, i) => i % 4 !== 3 || value === 255)).toBe(true);
    }
  });

  it("mixes looks from one end to the other", () => {
    expect(mix(LOOKS.manha, LOOKS.noite, 0)).toEqual(LOOKS.manha);
    expect(mix(LOOKS.manha, LOOKS.noite, 1)).toEqual(LOOKS.noite);
    expect(mix(LOOKS.manha, LOOKS.noite, 0.5).stars).toBe(0.5);
  });
});
