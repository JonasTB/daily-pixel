import type { City } from "../location/city";
import { writeLimit } from "./cache";
import { parseWeather, type Weather } from "./model";
import { MINUTE } from "./time";

const TIMEOUT = 10_000;
export const REFRESH_EVERY = 30 * MINUTE;

const FIELDS = "temperature_2m,weather_code,is_day";
export const weatherUrl = ({ latitude, longitude, timeZone }: City) =>
  `https://api.open-meteo.com/v1/forecast?${new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
    current: FIELDS,
    hourly: FIELDS,
    daily: "sunrise,sunset",
    timezone: timeZone,
    timeformat: "unixtime",
    temperature_unit: "celsius",
    forecast_days: "3",
  })}`;

/** `retryIn` is set when the server decides the wait; otherwise the failure is transient. `limited` marks a 429. */
interface Failure {
  retryIn?: number;
  limited?: boolean;
}

/** Retry-After comes either in seconds or as an HTTP date. */
function retryAfter(value: string | null, now: number) {
  if (value === null) return 0;
  const wait = /^\s*\d+\s*$/.test(value) ? Number(value) * 1000 : Date.parse(value) - now;
  return Number.isFinite(wait) ? wait : 0;
}

/** One request to Open-Meteo. The forecast and the city search share the same limit. */
export async function fetchJson(url: string, controller: AbortController): Promise<{ body: unknown } | Failure> {
  const timeout = setTimeout(() => controller.abort(), TIMEOUT);
  try {
    const response = await fetch(url, {
      cache: "no-store", // An old answer from the HTTP cache must never look like a new one.
      credentials: "omit",
      referrerPolicy: "no-referrer",
      signal: controller.signal,
    });
    if (response.status === 429) {
      const now = Date.now();
      const retryIn = Math.max(REFRESH_EVERY, retryAfter(response.headers.get("Retry-After"), now));
      writeLimit(now + retryIn, now);
      return { retryIn, limited: true };
    }
    if (response.status >= 400 && response.status < 500) return { retryIn: REFRESH_EVERY };
    if (!response.ok) return {};
    return { body: await response.json() };
  } catch {
    return {}; // Offline, timeout or an answer that is not JSON.
  } finally {
    clearTimeout(timeout);
  }
}

export async function requestWeather(city: City, controller: AbortController): Promise<{ weather: Weather } | Failure> {
  const answer = await fetchJson(weatherUrl(city), controller);
  if (!("body" in answer)) return answer;
  const weather = parseWeather(answer.body, Date.now(), city.timeZone);
  return weather ? { weather } : {};
}
