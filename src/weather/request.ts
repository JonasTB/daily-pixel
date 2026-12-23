import { parseWeather, type Weather } from "./model";
import { MINUTE, TIME_ZONE } from "./time";

const TIMEOUT = 10_000;
export const REFRESH_EVERY = 30 * MINUTE;

const FIELDS = "temperature_2m,weather_code,is_day";
export const WEATHER_URL = `https://api.open-meteo.com/v1/forecast?${new URLSearchParams({
  latitude: "-3.73",
  longitude: "-38.52",
  current: FIELDS,
  hourly: FIELDS,
  daily: "sunrise,sunset",
  timezone: TIME_ZONE,
  timeformat: "unixtime",
  temperature_unit: "celsius",
  forecast_days: "3",
})}`;

export type Result =
  | { weather: Weather }
  /** `retryIn` is set when the server decides the wait; otherwise the failure is transient. `limited` marks a 429. */
  | { retryIn?: number; limited?: boolean };

/** Retry-After comes either in seconds or as an HTTP date. */
function retryAfter(value: string | null, now: number) {
  if (value === null) return 0;
  const wait = /^\s*\d+\s*$/.test(value) ? Number(value) * 1000 : Date.parse(value) - now;
  return Number.isFinite(wait) ? wait : 0;
}

export async function requestWeather(controller: AbortController): Promise<Result> {
  const timeout = setTimeout(() => controller.abort(), TIMEOUT);
  try {
    const response = await fetch(WEATHER_URL, {
      cache: "no-store", // An old answer from the HTTP cache must never look like a new one.
      credentials: "omit",
      referrerPolicy: "no-referrer",
      signal: controller.signal,
    });
    if (response.status === 429) {
      const wait = retryAfter(response.headers.get("Retry-After"), Date.now());
      return { retryIn: Math.max(REFRESH_EVERY, wait), limited: true };
    }
    if (response.status >= 400 && response.status < 500) return { retryIn: REFRESH_EVERY };
    if (!response.ok) return {};
    const weather = parseWeather(await response.json(), Date.now());
    return weather ? { weather } : {};
  } catch {
    return {}; // Offline, timeout or an answer that is not JSON.
  } finally {
    clearTimeout(timeout);
  }
}
