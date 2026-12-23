import { HOUR } from "./time";

/** Model values at one instant. `null` means that the source has no value for the field. */
export interface Sample {
  time: number;
  temperature: number | null;
  code: number | null;
  isDay: boolean | null;
}

export interface SunTimes {
  sunrise: number | null;
  sunset: number | null;
}

/** A validated answer. All instants are in milliseconds. */
export interface Weather {
  /** When a valid network answer was received. Reading or rewriting the cache never changes it. */
  fetchedAt: number;
  current: Sample;
  hourly: Sample[];
  sun: SunTimes[];
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const isInstant = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) > 0;
const nullOr = (value: unknown, valid: boolean) => value === null || valid;

const isSample = (value: unknown): value is Sample =>
  isObject(value) &&
  isInstant(value.time) &&
  nullOr(value.temperature, Number.isFinite(value.temperature)) &&
  nullOr(value.code, Number.isInteger(value.code) && (value.code as number) >= 0) &&
  nullOr(value.isDay, typeof value.isDay === "boolean");

/** Both events fall on the same instant when the sun does not rise at all. */
const isSunTimes = (value: unknown): value is SunTimes =>
  isObject(value) &&
  nullOr(value.sunrise, isInstant(value.sunrise)) &&
  nullOr(value.sunset, isInstant(value.sunset)) &&
  (value.sunrise === null || value.sunset === null || (value.sunrise as number) <= (value.sunset as number));

const isIncreasing = (times: readonly number[]) => times.every((time, i) => i === 0 || time > times[i - 1]!);
/** Whole hours from the first one, which is not a whole UTC hour everywhere. */
const isHourly = (times: readonly number[]) =>
  isIncreasing(times) && times.every((time) => (time - times[0]!) % HOUR === 0);

/** The same check serves network answers and cache entries. Gaps are allowed: coverage is judged when shown. */
export function isWeather(value: unknown): value is Weather {
  return (
    isObject(value) &&
    isInstant(value.fetchedAt) &&
    isSample(value.current) &&
    Array.isArray(value.hourly) &&
    value.hourly.length > 0 &&
    value.hourly.every(isSample) &&
    isHourly(value.hourly.map((sample) => sample.time)) &&
    Array.isArray(value.sun) &&
    value.sun.every(isSunTimes)
  );
}

/** Seconds become milliseconds here and only here. Anything unexpected becomes NaN and fails the check. */
const toMs = (seconds: unknown) => (Number.isInteger(seconds) ? (seconds as number) * 1000 : Number.NaN);
const toMsOrNull = (seconds: unknown) => (seconds === null ? null : toMs(seconds));
const DAYLIGHT = new Map<unknown, boolean | null>([[1, true], [0, false], [null, null]]);

const toSample = (time: unknown, temperature: unknown, code: unknown, isDay: unknown) => ({
  time: toMs(time),
  temperature,
  code,
  isDay: DAYLIGHT.get(isDay),
});

const hasUnits = (units: unknown, expected: Record<string, string>) =>
  isObject(units) && Object.entries(expected).every(([key, unit]) => units[key] === unit);

const hasSeries = (block: unknown, keys: readonly string[]): block is Record<string, unknown[]> =>
  isObject(block) &&
  keys.every((key) => Array.isArray(block[key]) && block[key].length === (block.time as unknown[]).length);

const VALUES = { time: "unixtime", temperature_2m: "°C", weather_code: "wmo code" };

/** The name itself, or an alias that Intl resolves to the same zone, such as Asia/Calcutta and Asia/Kolkata. */
function isSameZone(value: unknown, timeZone: string) {
  if (value === timeZone) return true;
  const canonical = (zone: string) => new Intl.DateTimeFormat("en", { timeZone: zone }).resolvedOptions().timeZone;
  try {
    return typeof value === "string" && canonical(value) === canonical(timeZone);
  } catch {
    return false;
  }
}

/** Converts an Open-Meteo answer, or returns undefined when anything in it is not as agreed. */
export function parseWeather(raw: unknown, fetchedAt: number, timeZone: string): Weather | undefined {
  if (!isObject(raw) || !isSameZone(raw.timezone, timeZone)) return;
  const { current, hourly, daily } = raw;
  if (!hasUnits(raw.current_units, { ...VALUES, interval: "seconds" }) || !hasUnits(raw.hourly_units, VALUES)) return;
  if (!hasUnits(raw.daily_units, { time: "unixtime", sunrise: "unixtime", sunset: "unixtime" })) return;
  if (!isObject(current) || !Number.isInteger(current.interval) || (current.interval as number) <= 0) return;
  if (!hasSeries(hourly, ["time", "temperature_2m", "weather_code", "is_day"])) return;
  if (!hasSeries(daily, ["time", "sunrise", "sunset"])) return;
  const days = daily.time!.map(toMs);
  if (!days.every(isInstant) || !isIncreasing(days)) return;

  const weather: unknown = {
    fetchedAt,
    current: toSample(current.time, current.temperature_2m, current.weather_code, current.is_day),
    hourly: hourly.time!.map((time, i) =>
      toSample(time, hourly.temperature_2m![i], hourly.weather_code![i], hourly.is_day![i]),
    ),
    sun: days.map((_, i) => ({ sunrise: toMsOrNull(daily.sunrise![i]), sunset: toMsOrNull(daily.sunset![i]) })),
  };
  return isWeather(weather) ? weather : undefined;
}
