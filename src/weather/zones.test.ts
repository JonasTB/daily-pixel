import { afterEach, describe, expect, it, vi } from "vitest";
import { LOOKS } from "../scene/looks";
import { answer, NOON } from "./fixture";
import { isWeather, parseWeather, type SunTimes, type Weather } from "./model";
import { describe as describeReading } from "./reading";
import { sceneryOf } from "./scenery";
import { DAY, HOUR, localTime, MINUTE } from "./time";
import { upcoming } from "./window";

const weatherAt = (now: number, timezone: string, offset: number, code = 0) =>
  parseWeather(answer(now, {}, () => ({ code }), { timezone, offset }), now, timezone)!;
const labels = (weather: Weather | undefined, now: number, zone: string) =>
  upcoming(weather, now, zone).map(({ time }) => localTime(zone).time(time));

afterEach(() => vi.unstubAllEnvs());

describe("cities that are not a whole number of hours away from UTC", () => {
  it.each([
    ["Asia/Kolkata", 5.5 * HOUR, "20:30", "21:00", 30 * MINUTE],
    ["Asia/Kathmandu", 5.75 * HOUR, "20:45", "21:00", 15 * MINUTE],
    ["America/St_Johns", -3.5 * HOUR, "11:30", "12:00", 30 * MINUTE],
  ])("follows the local clock in %s", (zone, offset, clock, next, phase) => {
    const weather = weatherAt(NOON, zone, offset);
    expect(weather.hourly[0]!.time % HOUR).toBe(phase);
    expect(localTime(zone).time(NOON)).toBe(clock);
    const hours = upcoming(weather, NOON, zone);
    expect(hours).toHaveLength(24);
    expect(hours.every(({ time, sample }) => sample?.time === time)).toBe(true);
    expect(hours[0]!.time).toBeGreaterThan(NOON);
    expect(hours[23]!.time).toBeLessThanOrEqual(NOON + DAY);
    expect(labels(weather, NOON, zone)[0]).toBe(next);
    // The first of the hours of tomorrow is midnight.
    expect(localTime(zone).time(hours.find((hour) => hour.tomorrow)!.time)).toBe("00:00");
    // Without an answer the positions are the same, only empty.
    expect(upcoming(undefined, NOON, zone).map((hour) => hour.time)).toEqual(hours.map((hour) => hour.time));
  });

  it("excludes an hour equal to now", () => {
    const now = NOON + 30 * MINUTE; // 21:00 in India.
    expect(labels(weatherAt(now, "Asia/Kolkata", 5.5 * HOUR), now, "Asia/Kolkata")[0]).toBe("22:00");
  });

  it("keeps the position of missing hours, even when the series starts later", () => {
    const zone = "Asia/Kathmandu";
    const weather = weatherAt(NOON, zone, 5.75 * HOUR);
    const all = upcoming(weather, NOON, zone).map((hour) => hour.time);
    weather.hourly = weather.hourly.filter(({ time }) => time > NOON + 3 * HOUR && time !== all[9]);
    expect(isWeather(weather)).toBe(true);
    const hours = upcoming(weather, NOON, zone);
    expect(hours.map((hour) => hour.time)).toEqual(all);
    expect(hours.flatMap((hour, i) => (hour.sample ? [] : i))).toEqual([0, 1, 2, 9]);
  });

  it("rejects an hour out of step with the others", () => {
    const raw = answer(NOON, {}, undefined, { timezone: "Asia/Kathmandu", offset: 5.75 * HOUR });
    raw.hourly.time[4]! += 15 * 60;
    expect(parseWeather(raw, NOON, "Asia/Kathmandu")).toBeUndefined();
  });
});

describe("timezone of the answer", () => {
  const parse = (received: string, zone: string) =>
    parseWeather(answer(NOON, {}, undefined, { timezone: received, offset: 0 }), NOON, zone);

  it("accepts the same zone under another name, and nothing else", () => {
    expect(parse("Asia/Calcutta", "Asia/Kolkata")).toBeDefined();
    expect(parse("Asia/Kolkata", "Asia/Calcutta")).toBeDefined();
    // Same offset today is not the same zone.
    expect(parse("America/Bahia", "America/Fortaleza")).toBeUndefined();
    expect(parse("Asia/Atlantis", "Asia/Kolkata")).toBeUndefined();
    expect(parse(null as never, "Asia/Kolkata")).toBeUndefined();
  });
});

describe("clock changes", () => {
  const NEW_YORK = "America/New_York";
  const read = (weather: Weather, now: number, position: number) =>
    describeReading({ weather, cached: false, status: "ready" }, now, NEW_YORK, upcoming(weather, now, NEW_YORK)[position]);

  it("tells the two hours apart when the clock goes back", () => {
    const now = Date.UTC(2026, 10, 1, 3, 30); // 23:30 on 31/10, a day before a day of 25 hours.
    const weather = weatherAt(now, NEW_YORK, -4 * HOUR, 61);
    expect(labels(weather, now, NEW_YORK).slice(0, 4)).toEqual(["00:00", "01:00", "01:00", "02:00"]);
    expect(read(weather, now, 0)).toMatchObject({ validity: "Previsão: amanhã, 01/11, às 00:00", note: "Precipitação entre 23:00 e 00:00" });
    expect(read(weather, now, 1)).toMatchObject({ validity: "Previsão: 01/11, 01:00 GMT-4", note: "Precipitação: 1 h até 01:00 GMT-4" });
    expect(read(weather, now, 2)).toMatchObject({ validity: "Previsão: 01/11, 01:00 GMT-5", note: "Precipitação: 1 h até 01:00 GMT-5" });
    expect(read(weather, now, 3)).toMatchObject({ validity: "Previsão: amanhã, 01/11, às 02:00", note: "Precipitação: 1 h até 02:00" });
  });

  it("shows the offset of a repeated estimate and fetch", () => {
    const now = Date.UTC(2026, 10, 1, 6, 15); // 01:15 for the second time.
    const weather = weatherAt(now, NEW_YORK, -4 * HOUR);
    expect(describeReading({ weather, cached: false, status: "ready" }, now, NEW_YORK)).toMatchObject({
      validity: "Estimativa: 01/11, 01:15 GMT-5",
      fetched: "Última busca: 01/11, 01:15 GMT-5",
    });
  });

  it("skips the hour that does not exist", () => {
    const now = Date.UTC(2027, 2, 14, 4, 30); // 23:30 on 13/03.
    expect(labels(weatherAt(now, NEW_YORK, -5 * HOUR), now, NEW_YORK).slice(0, 4)).toEqual(["00:00", "01:00", "03:00", "04:00"]);
  });

  it("does not call tomorrow the day after a day of 23 hours", () => {
    const now = Date.UTC(2027, 2, 14, 4, 30);
    const weather = weatherAt(now, NEW_YORK, -5 * HOUR);
    const hours = upcoming(weather, now, NEW_YORK);
    expect(hours.filter((hour) => hour.tomorrow)).toHaveLength(23);
    expect(hours[23]).toMatchObject({ tomorrow: false, later: true });
    expect(read(weather, now, 23).validity).toBe("Previsão: 15/03, às 00:00");
  });

  it("has no tomorrow at the start of a day of 25 hours", () => {
    const now = Date.UTC(2026, 10, 1, 4);
    expect(upcoming(weatherAt(now, NEW_YORK, -4 * HOUR), now, NEW_YORK).some((hour) => hour.tomorrow || hour.later)).toBe(false);
  });

  it("knows the half hour of Lord Howe", () => {
    const { repeated } = localTime("Australia/Lord_Howe");
    const change = Date.UTC(2026, 3, 4, 15); // 02:00 becomes 01:30.
    expect([-45, -30, -15, 0, 15, 30].map((minutes) => repeated(change + minutes * MINUTE))).toEqual([
      undefined, "GMT+11", "GMT+11", "GMT+10:30", "GMT+10:30", undefined,
    ]);
  });
});

describe("civil days", () => {
  it("uses the day of the city, not of the device or of UTC", () => {
    const now = Date.UTC(2026, 11, 31, 12); // Already 2027 in Kiritimati, 02:00.
    const hours = upcoming(undefined, now, "Pacific/Kiritimati");
    expect(localTime("Pacific/Kiritimati").day(now)).toBe("2027-01-01");
    expect(hours.findIndex((hour) => hour.tomorrow)).toBe(21);
  });

  it.each(["Asia/Tokyo", "America/Los_Angeles"])("does not depend on a device in %s", async (device) => {
    const zone = "Asia/Kathmandu";
    const expected = labels(undefined, NOON, zone);
    vi.stubEnv("TZ", device);
    vi.resetModules();
    const time = await import("./time");
    const window = await import("./window");
    const hours = window.upcoming(undefined, NOON, zone);
    expect(hours.map((hour) => time.localTime(zone).time(hour.time))).toEqual(expected);
  });
});

describe("polar light", () => {
  const TROMSO = "Europe/Oslo";
  const MCMURDO = "Antarctica/McMurdo";
  const look = (time: number, isDay: boolean | null, sun: SunTimes[], zone: string) =>
    sceneryOf({ time, temperature: 0, code: 0, isDay }, sun, zone).look;

  it("accepts a sun that does not rise and keeps the night", () => {
    const midnight = Date.UTC(2026, 11, 22, 23);
    const raw = answer(NOON, {}, undefined, { timezone: TROMSO, offset: HOUR });
    raw.daily.sunrise = raw.daily.time.slice();
    raw.daily.sunset = raw.daily.time.slice();
    const { sun } = parseWeather(raw, NOON, TROMSO)!;
    expect(sun[0]).toEqual({ sunrise: midnight, sunset: midnight });
    for (let hour = 0; hour < 24; hour++) expect(look(midnight + hour * HOUR, false, sun, TROMSO)).toBe(LOOKS.noite);
    expect(look(midnight + 12 * HOUR, true, sun, TROMSO)).toBe(LOOKS.tarde);
  });

  it("keeps the daylight when the sun sets only at the next midnight", () => {
    const midnight = Date.UTC(2026, 11, 22, 11); // UTC+13.
    const sun = [0, 1, 2].map((i) => ({ sunrise: midnight + i * DAY, sunset: midnight + (i + 1) * DAY }));
    for (let hour = 0; hour < 48; hour++) expect(look(midnight + hour * HOUR, true, sun, MCMURDO)).toBe(LOOKS.tarde);
  });
});
