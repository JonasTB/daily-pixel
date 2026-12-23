import type { City } from "../location/city";
import { readCache, readLimit, writeCache } from "./cache";
import { isStale } from "./freshness";
import type { Weather } from "./model";
import { REFRESH_EVERY, requestWeather } from "./request";
import { MINUTE } from "./time";
import { currentSample, upcoming } from "./window";

export interface Snapshot {
  weather?: Weather;
  /** The answer on screen came from localStorage, not from this visit. */
  cached: boolean;
  status: "loading" | "ready" | "failed";
}

const BACKOFF = [1, 5, 15].map((minutes) => minutes * MINUTE);

export function openSnapshot(city: City): Snapshot {
  const weather = readCache(city, Date.now());
  return { weather, cached: weather !== undefined, status: "loading" };
}

/** Keeps the weather of one city up to date until the returned function is called. */
export function startUpdates(city: City, initial: Snapshot, onChange: (snapshot: Snapshot) => void) {
  let snapshot = initial;
  let running: AbortController | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let failures = 0;
  let nextAt = 0;

  const publish = (change: Partial<Snapshot>) => {
    snapshot = { ...snapshot, ...change };
    onChange(snapshot);
  };

  async function update() {
    // Every trigger shares the request in progress.
    if (running) return;
    clearTimeout(timer);
    // A limit received before a reload, for another city, by the search or by another tab holds back every trigger.
    const limit = readLimit(Date.now());
    if (limit > Date.now()) {
      nextAt = limit;
      failures ||= 1;
      publish({ status: "failed" });
      schedule();
      return;
    }
    const request = new AbortController();
    running = request;
    const result = await requestWeather(city, request);
    if (running !== request) return; // Stopped meanwhile.
    running = undefined;
    const now = Date.now();
    if ("weather" in result) {
      failures = 0;
      nextAt = now + REFRESH_EVERY;
      const weather = writeCache(city, result.weather, now);
      publish({ weather, cached: weather !== result.weather, status: "ready" });
    } else {
      nextAt = now + (result.retryIn ?? BACKOFF[failures] ?? REFRESH_EVERY);
      failures++;
      publish({ status: "failed" });
    }
    schedule();
  }

  function schedule() {
    clearTimeout(timer);
    if (running || document.hidden) return;
    const wait = nextAt - Date.now();
    if (wait <= 0) void update();
    // Short steps notice a computer that slept, when timers stand still.
    else timer = setTimeout(schedule, Math.min(wait, MINUTE));
  }

  /** Back to the tab or to the network: refresh early when needed, but never cut a wait after a failure. */
  function resume() {
    const now = Date.now();
    const { weather } = snapshot;
    const current = currentSample(weather, now);
    const outdated =
      !weather ||
      !current ||
      isStale(current.time, now) ||
      isStale(weather.fetchedAt, now) ||
      upcoming(weather, now, city.timeZone).some((hour) => !hour.sample);
    if (!document.hidden && failures === 0 && outdated) void update();
    else schedule();
  }

  document.addEventListener("visibilitychange", resume);
  window.addEventListener("online", resume);
  void update();

  return () => {
    document.removeEventListener("visibilitychange", resume);
    window.removeEventListener("online", resume);
    clearTimeout(timer);
    running?.abort();
    running = undefined;
  };
}
