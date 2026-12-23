import { afterEach, describe, expect, it, vi } from "vitest";
import { answer, NOON, ZONE } from "./fixture";
import { parseWeather } from "./model";
import { describe as describeReading } from "./reading";
import { HOUR, MINUTE } from "./time";
import { currentSample, upcoming } from "./window";

const weatherAt = (now: number, ...rest: [Parameters<typeof answer>[1]?, Parameters<typeof answer>[2]?]) =>
  parseWeather(answer(now, ...rest), now, ZONE)!;
const local = (year: number, month: number, day: number, hour: number, minute = 0) =>
  Date.UTC(year, month - 1, day, hour + 3, minute);

afterEach(() => vi.unstubAllEnvs());

describe("upcoming", () => {
  it.each([
    ["an exact hour", local(2026, 12, 23, 12), local(2026, 12, 23, 13), 11],
    ["a minute before the hour", local(2026, 12, 23, 12, 59), local(2026, 12, 23, 13), 11],
    ["exactly midnight", local(2026, 12, 23, 0), local(2026, 12, 23, 1), 23],
    ["a minute before midnight", local(2026, 12, 23, 23, 59), local(2026, 12, 24, 0), 0],
    ["the end of a month", local(2027, 2, 28, 20, 30), local(2027, 2, 28, 21), 3],
    ["the end of a year", local(2026, 12, 31, 20, 30), local(2026, 12, 31, 21), 3],
  ])("starts after now and marks tomorrow at %s", (_, now, first, hoursToday) => {
    const hours = upcoming(weatherAt(now), now, ZONE);
    expect(hours).toHaveLength(24);
    expect(hours[0]!.time).toBe(first);
    expect(hours[0]!.time).toBeGreaterThan(now);
    expect(hours[23]!.time).toBeLessThanOrEqual(now + 24 * HOUR);
    expect(hours.filter((hour) => !hour.tomorrow)).toHaveLength(hoursToday);
    expect(hours.every((hour) => hour.sample?.time === hour.time)).toBe(true);
  });

  it.each(["Asia/Tokyo", "America/Los_Angeles", "Asia/Kolkata"])("shows Fortaleza time on a device in %s", async (zone) => {
    vi.stubEnv("TZ", zone);
    expect(new Date(NOON).getHours()).not.toBe(12);
    // The formatters are created on import, so they must be loaded again on this device.
    vi.resetModules();
    const time = await import("./time");
    const { upcoming: upcomingThere } = await import("./window");
    const there = time.localTime(ZONE);
    expect(`${there.date(NOON)} às ${there.time(NOON)}`).toBe("23/12 às 12:00");
    expect(upcomingThere(undefined, NOON, ZONE).findIndex((hour) => hour.tomorrow)).toBe(11);
  });

  it("keeps the position of hours without data", () => {
    const now = NOON + 10 * MINUTE;
    const weather = weatherAt(now, {}, (offset) => (offset === 2 ? { temperature: null, code: null } : {}));
    weather.hourly = weather.hourly.filter((sample) => sample.time !== NOON + 5 * HOUR);
    const missing = upcoming(weather, now, ZONE).flatMap((hour, i) => (hour.sample ? [] : i + 1));
    expect(missing).toEqual([2, 5]);
    expect(describeReading({ weather, cached: false, status: "ready" }, now, ZONE, upcoming(weather, now, ZONE)[1])).toMatchObject({
      badges: ["Sem previsão"],
      condition: "Condição indisponível",
      temperature: undefined,
      validity: "Sem previsão: hoje, 23/12, às 14:00",
    });
  });
});

describe("states over time", () => {
  const weather = weatherAt(NOON);
  const at = (age: number, cached = false, hour?: number) => {
    const now = NOON + age;
    return describeReading({ weather, cached, status: "ready" }, now, ZONE, hour === undefined ? undefined : upcoming(weather, now, ZONE)[hour]);
  };
  const SECOND = 1000;

  it.each([
    [0, ["Condição atual estimada por modelo"], "30°"],
    [30 * MINUTE - SECOND, ["Condição atual estimada por modelo"], "30°"],
    [30 * MINUTE, ["Última estimativa do modelo", "Dados desatualizados"], "30°"],
    [3 * HOUR - SECOND, ["Última estimativa do modelo", "Dados desatualizados"], "30°"],
    [3 * HOUR, [], undefined],
  ])("labels an estimate of %i ms", (age, badges, temperature) => {
    expect(at(age)).toMatchObject({ badges, temperature });
    expect(at(age, true).badges).toEqual([...badges, "Dados em cache"]);
    expect(at(age).fetched).toBe("Última busca: 23/12 às 12:00");
  });

  it("explains an expired estimate and still offers the covered forecast", () => {
    expect(at(3 * HOUR)).toMatchObject({
      condition: "Condição atual indisponível",
      validity: "Última estimativa: 23/12 às 12:00",
    });
    expect(at(3 * HOUR, true, 0)).toMatchObject({
      badges: ["Previsão", "Dados desatualizados", "Dados em cache"],
      temperature: "27°",
      validity: "Previsão: hoje, 23/12, às 16:00",
    });
  });

  it("ages the forecast by its fetch time", () => {
    expect(at(30 * MINUTE - SECOND, false, 0).badges).toEqual(["Previsão"]);
    expect(at(30 * MINUTE, false, 0).badges).toEqual(["Previsão", "Dados desatualizados"]);
  });

  it("shows the estimate and the fetch times separately", () => {
    const later = parseWeather(answer(NOON), NOON + 12 * MINUTE, ZONE)!;
    expect(describeReading({ weather: later, cached: false, status: "ready" }, NOON + 12 * MINUTE, ZONE)).toMatchObject({
      validity: "Estimativa válida em 23/12 às 12:00",
      fetched: "Última busca: 23/12 às 12:12",
    });
  });

  it("tolerates 5 minutes of clock difference, not more", () => {
    const sample = (time: number) => currentSample(weatherAt(NOON, { time }), NOON);
    expect(sample(NOON + 5 * MINUTE)).toBeDefined();
    expect(sample(NOON + 5 * MINUTE + SECOND)).toBeUndefined();
  });

  it("keeps a valid temperature with an unknown code and explains precipitation hours", () => {
    const odd = weatherAt(NOON, { code: 42 }, () => ({ code: 61 }));
    expect(describeReading({ weather: odd, cached: false, status: "ready" }, NOON, ZONE)).toMatchObject({
      temperature: "30°",
      condition: "Condição indisponível",
      note: undefined,
    });
    expect(describeReading({ weather: odd, cached: false, status: "ready" }, NOON, ZONE, upcoming(odd, NOON, ZONE)[0]).note).toBe(
      "Precipitação entre 12:00 e 13:00",
    );
  });
});
