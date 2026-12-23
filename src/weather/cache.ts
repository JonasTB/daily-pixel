import { isFuture } from "./freshness";
import { isWeather, type Weather } from "./model";

export const CACHE_KEY = "daily-pixel:weather:fortaleza:v1";
const VERSION = 1;
/** Separate from the answer, because the limit also applies when there is no answer to keep. */
export const LIMIT_KEY = "daily-pixel:weather:fortaleza:limit:v1";

/** Returns the last valid answer untouched. Unusable entries count as absent. */
export function readCache(now: number): Weather | undefined {
  try {
    const entry = JSON.parse(localStorage.getItem(CACHE_KEY) ?? "null");
    if (entry?.version !== VERSION || !isWeather(entry.weather) || isFuture(entry.weather.fetchedAt, now)) return;
    return entry.weather;
  } catch {
    return; // Storage blocked or entry damaged: the app continues in memory.
  }
}

/**
 * Stores an answer unless another tab already stored a later one, and returns the winner.
 * Best effort: localStorage has no atomic compare and write.
 */
export function writeCache(weather: Weather, now: number): Weather {
  const stored = readCache(now);
  if (stored && stored.fetchedAt > weather.fetchedAt) return stored;
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({ version: VERSION, weather }));
  } catch {
    // Storage full or blocked: the answer still lives in memory.
  }
  return weather;
}

/** The instant from which the server accepts requests again, or 0 without a known limit. */
export function readLimit(now: number): number {
  try {
    const { since, until } = JSON.parse(localStorage.getItem(LIMIT_KEY) ?? "{}");
    // Set in the future means that the clock went back: its end would be too far away.
    return Number.isFinite(since) && Number.isFinite(until) && !isFuture(since, now) ? until : 0;
  } catch {
    return 0;
  }
}

/** Keeps the limit across reloads, unless another tab already stored a later one. */
export function writeLimit(until: number, now: number) {
  if (readLimit(now) >= until) return;
  try {
    localStorage.setItem(LIMIT_KEY, JSON.stringify({ since: now, until }));
  } catch {
    // Storage full or blocked: the wait still lives in memory.
  }
}
