import { CATALOG, type City, FORTALEZA } from "../location/city";
import { isFuture } from "./freshness";
import { isWeather, type Weather } from "./model";

/** The key of Fortaleza is older than the other cities and keeps the answers already stored. */
export const cacheKey = ({ id }: City) => `daily-pixel:weather:${id === FORTALEZA.id ? "fortaleza" : id}:v1`;
const VERSION = 1;
/** Separate from the answers: one limit for every city and for the search. Its name is from when there was one city. */
export const LIMIT_KEY = "daily-pixel:weather:fortaleza:limit:v1";

/** Returns the last valid answer untouched. Unusable entries count as absent. */
export function readCache(city: City, now: number): Weather | undefined {
  try {
    const entry = JSON.parse(localStorage.getItem(cacheKey(city)) ?? "null");
    if (entry?.version !== VERSION || !isWeather(entry.weather) || isFuture(entry.weather.fetchedAt, now)) return;
    return entry.weather;
  } catch {
    return; // Storage blocked or entry damaged: the app continues in memory.
  }
}

/** Only the catalog and the last city from the search keep their answers. */
function removeOthers(city: City) {
  if (CATALOG.includes(city)) return;
  const kept = [city, ...CATALOG].map(cacheKey);
  for (const key of Object.keys(localStorage)) {
    if (/^daily-pixel:weather:\d+:v\d+$/.test(key) && !kept.includes(key)) localStorage.removeItem(key);
  }
}

/**
 * Stores an answer unless another tab already stored a later one, and returns the winner.
 * Best effort: localStorage has no atomic compare and write.
 */
export function writeCache(city: City, weather: Weather, now: number): Weather {
  const stored = readCache(city, now);
  if (stored && stored.fetchedAt > weather.fetchedAt) return stored;
  try {
    removeOthers(city);
    localStorage.setItem(cacheKey(city), JSON.stringify({ version: VERSION, weather }));
  } catch {
    // Storage full or blocked: the answer still lives in memory.
  }
  return weather;
}

interface Limit {
  since: number;
  until: number;
}

/** Holds the limit when it cannot be stored, so that changing the city does not cut the wait. */
let unsaved: Limit | undefined;

function storedLimit(): Partial<Limit> | null {
  try {
    return JSON.parse(localStorage.getItem(LIMIT_KEY) ?? "null");
  } catch {
    return null;
  }
}

/** The instant from which the server accepts requests again, or 0 without a known limit. */
export function readLimit(now: number): number {
  const ends = [storedLimit(), unsaved].map((limit) =>
    // Set in the future means that the clock went back: its end would be too far away.
    Number.isFinite(limit?.since) && Number.isFinite(limit?.until) && !isFuture(limit!.since!, now) ? limit!.until! : 0,
  );
  return Math.max(...ends);
}

/** Keeps the limit across reloads, unless a later one is already known. */
export function writeLimit(until: number, now: number) {
  if (readLimit(now) >= until) return;
  const limit: Limit = { since: now, until };
  try {
    localStorage.setItem(LIMIT_KEY, JSON.stringify(limit));
  } catch {
    unsaved = limit;
  }
}
