import { describe, expect, it } from "vitest";
import { LOOKS } from "../scene/looks";
import { createScene } from "../scene/render";
import { CONDITIONS } from "./conditions";
import { answer, NOON, ZONE } from "./fixture";
import { parseWeather } from "./model";
import { sceneryOf } from "./scenery";
import { HOUR, MINUTE } from "./time";

const { sun } = parseWeather(answer(NOON), NOON, ZONE)!;
const at = (hour: number, code: number | null, isDay: boolean | null = true, events = sun) =>
  sceneryOf({ time: NOON + (hour - 12) * HOUR, temperature: 27, code, isDay }, events, ZONE);
const NEUTRAL = { sun: 0, moon: 0, stars: 0, clouds: 0, overcast: 0, rain: 0, sky: LOOKS.tarde.sky };

describe("conditions", () => {
  it("covers the agreed codes with labels that fit the phone", () => {
    expect([...CONDITIONS.keys()]).toEqual([
      0, 1, 2, 3, 45, 48, 51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 71, 73, 75, 77, 80, 81, 82, 85, 86, 95, 96, 99,
    ]);
    const labels = [...CONDITIONS.values()].map((condition) => condition.label);
    for (const label of [...labels, "Condição atual indisponível", "Condição indisponível"]) {
      expect(label.length).toBeLessThanOrEqual(27);
      expect(label).toMatch(/^[a-záéíóúâêôãõç ]+$/i);
    }
  });

  it.each([
    [[51, 53, 55, 56, 57], 0.25],
    [[61, 63, 65, 66, 67, 80, 81, 82, 95, 96, 99], 1],
    [[3, 45, 48, 71, 73, 75, 77, 85, 86], 0],
  ])("draws codes %j under dense clouds with rain %d", (codes, rain) => {
    for (const code of codes) {
      for (const [hour, isDay] of [[6, true], [12, true], [17, true], [21, false]] as const) {
        expect(at(hour, code, isDay).look).toMatchObject({ rain, overcast: 1, sun: 0, moon: 0, stars: 0 });
      }
    }
  });
});

describe("light", () => {
  it("uses the sunrise palette in the first hour of light and the sunset one in the last", () => {
    expect(at(5 + 22 / 60, 0).look).toBe(LOOKS.manha);
    expect(at(6 + 21 / 60, 0).look).toBe(LOOKS.manha);
    expect(at(6 + 22 / 60, 0).look).toBe(LOOKS.tarde);
    expect(at(16 + 42 / 60, 0).look).toBe(LOOKS.tarde);
    expect(at(16 + 43 / 60, 0).look).toBe(LOOKS["por-do-sol"]);
    expect(at(12, 0, false).look).toBe(LOOKS.noite);
    // The events of tomorrow belong to tomorrow.
    expect(at(24 + 6, 0).look).toBe(LOOKS.manha);
  });

  it("falls back without solar events or without is_day", () => {
    expect(at(6, 0, true, []).look).toBe(LOOKS.tarde);
    expect(at(21, 0, null).look).toBe(LOOKS.noite);
    expect(at(12, 0, null).look).toBe(LOOKS.tarde);
    expect(at(12, 61, null, []).look).toMatchObject(NEUTRAL);
  });

  it("is neutral without a valid condition", () => {
    for (const { look, scenario } of [at(12, null), at(21, 42, false), sceneryOf(undefined, sun, ZONE)]) {
      expect(look).toMatchObject(NEUTRAL);
      expect(scenario).toBeUndefined();
    }
  });

  it("adds clouds without hiding the sun or the moon", () => {
    expect(at(21, 1, false).look.clouds).toBeGreaterThan(LOOKS.noite.clouds);
    expect(at(21, 2, false).look).toMatchObject({ clouds: 1, overcast: 1, moon: 1, rain: 0 });
    expect(at(12, 2).look).toMatchObject({ overcast: 1, sun: 1, rain: 0 });
  });

  it("keeps the same object while the picture is the same", () => {
    expect(at(12, 61).look).toBe(at(13 + MINUTE / HOUR, 65).look);
    expect(at(12, null).look).toBe(sceneryOf(undefined, [], ZONE).look);
    expect(at(12, 61).look).not.toBe(at(12, 51).look);
  });
});

describe("rainy night", () => {
  it("keeps a dark sky, lit windows and visible rain", () => {
    const paint = (look = LOOKS.noite) => {
      const pixels = new Uint8ClampedArray(168 * 362 * 4);
      createScene(168, 362).render(pixels, look, 12);
      return pixels;
    };
    const difference = (a: Uint8ClampedArray, b: Uint8ClampedArray) => a.filter((value, i) => value !== b[i]).length;
    const brightness = (pixels: Uint8ClampedArray) =>
      pixels.subarray(0, 168 * 120 * 4).reduce((sum, value, i) => (i % 4 === 3 ? sum : sum + value), 0);
    const { look } = at(21, 63, false);
    expect(look).toMatchObject({ sky: LOOKS.noite.sky, lamps: 1, rain: 1 });
    expect(brightness(paint(look))).toBeLessThan(brightness(paint(LOOKS.chuva)) * 0.6);
    expect(difference(paint(look), paint({ ...look, rain: 0 }))).toBeGreaterThan(500);
    expect(difference(paint(look), paint({ ...look, lamps: 0 }))).toBeGreaterThan(50);
  });
});
