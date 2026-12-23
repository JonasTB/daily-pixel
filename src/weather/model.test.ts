import { describe, expect, it } from "vitest";
import { answer, NOON, ZONE } from "./fixture";
import { isWeather, parseWeather } from "./model";

type Raw = ReturnType<typeof answer>;
const parseWith = (change: (raw: Raw) => unknown) => {
  const raw = answer(NOON);
  const replaced = change(raw);
  return parseWeather(replaced ?? raw, NOON, ZONE);
};

describe("parseWeather", () => {
  it("converts seconds to milliseconds and keeps the fetch time", () => {
    const weather = parseWeather(answer(NOON), NOON + 5, ZONE)!;
    expect(weather.fetchedAt).toBe(NOON + 5);
    expect(weather.current).toEqual({ time: NOON, temperature: 29.6, code: 1, isDay: true });
    expect(weather.hourly).toHaveLength(72);
    expect(weather.hourly[0]!.time).toBe(Date.UTC(2026, 11, 23, 3));
    expect(weather.sun[0]).toEqual({ sunrise: Date.UTC(2026, 11, 23, 8, 22), sunset: Date.UTC(2026, 11, 23, 20, 43) });
  });

  it("accepts null fields, unknown codes and missing hours", () => {
    const weather = parseWith((raw) => {
      raw.current.temperature_2m = null as never;
      raw.current.weather_code = 42;
      raw.hourly.is_day[3] = null as never;
      raw.daily.sunrise[0] = null as never;
      for (const series of Object.values(raw.hourly)) (series as unknown[]).splice(10, 2);
    });
    expect(weather).toMatchObject({ current: { temperature: null, code: 42 }, sun: [{ sunrise: null }, {}, {}] });
    expect(weather!.hourly[3]!.isDay).toBeNull();
    expect(weather!.hourly).toHaveLength(70);
  });

  it.each<[string, (raw: Raw) => unknown]>([
    ["an API error", () => ({ error: true, reason: "x" })],
    ["a list", () => []],
    ["another timezone", (raw) => ({ ...raw, timezone: "GMT" })],
    ["fahrenheit", (raw) => void (raw.hourly_units.temperature_2m = "°F")],
    ["ISO times", (raw) => void (raw.current_units.time = "iso8601")],
    ["solar events in another unit", (raw) => void (raw.daily_units.sunset = "iso8601")],
    ["no current block", (raw) => ({ ...raw, current: undefined })],
    ["a missing current field", (raw) => void delete (raw.current as Partial<Raw["current"]>).weather_code],
    ["an invalid interval", (raw) => void (raw.current.interval = 0)],
    ["a fractional time", (raw) => void (raw.current.time += 0.5)],
    ["a text time", (raw) => void (raw.hourly.time[4] = "x" as never)],
    ["a text temperature", (raw) => void (raw.hourly.temperature_2m[4] = "27" as never)],
    ["an infinite temperature", (raw) => void (raw.current.temperature_2m = Number.POSITIVE_INFINITY)],
    ["a fractional code", (raw) => void (raw.hourly.weather_code[4] = 1.5)],
    ["is_day other than 0 or 1", (raw) => void (raw.hourly.is_day[4] = 2)],
    ["a shorter series", (raw) => void raw.hourly.weather_code.pop()],
    ["no hours", (raw) => void Object.values(raw.hourly).forEach((series) => (series.length = 0))],
    ["a repeated hour", (raw) => void (raw.hourly.time[4] = raw.hourly.time[3]!)],
    ["hours out of order", (raw) => void raw.hourly.time.reverse()],
    ["times off the hour", (raw) => void (raw.hourly.time[4]! += 60)],
    ["repeated days", (raw) => void (raw.daily.time[1] = raw.daily.time[0]!)],
    ["sunset before sunrise", (raw) => void (raw.daily.sunset[0] = raw.daily.sunrise[0]! - 1)],
  ])("rejects %s", (_, change) => {
    expect(parseWith(change)).toBeUndefined();
  });

  it("applies the same rules to stored content", () => {
    const weather = parseWeather(answer(NOON), NOON, ZONE)!;
    expect(isWeather(JSON.parse(JSON.stringify(weather)))).toBe(true);
    expect(isWeather({ ...weather, fetchedAt: "now" })).toBe(false);
    expect(isWeather({ ...weather, hourly: [...weather.hourly].reverse() })).toBe(false);
    expect(isWeather({ ...weather, current: { ...weather.current, isDay: 1 } })).toBe(false);
  });
});
