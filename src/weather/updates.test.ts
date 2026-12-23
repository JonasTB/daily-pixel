import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CATALOG, type City, FORTALEZA } from "../location/city";
import { cacheKey, LIMIT_KEY, readCache, writeCache } from "./cache";
import { answer, NOON, ZONE } from "./fixture";
import { parseWeather } from "./model";
import { weatherUrl } from "./request";
import { describe as describeReading } from "./reading";
import { HOUR, MINUTE } from "./time";
import { openSnapshot, type Snapshot, startUpdates } from "./updates";

const SECOND = 1000;
/** Written out: answers stored before there were other cities must still be found. */
const CACHE_KEY = "daily-pixel:weather:fortaleza:v1";
const fetchMock = vi.fn<(url: string, init: RequestInit) => Promise<Response>>();
const ok = () => Promise.resolve(Response.json(answer(Date.now())));
const status = (code: number, headers?: HeadersInit) => () => Promise.resolve(new Response("{}", { status: code, headers }));
const offline = () => Promise.reject(new TypeError("offline"));
const never = (_: string, { signal }: RequestInit) =>
  new Promise<Response>((_, reject) => signal!.addEventListener("abort", () => reject(signal!.reason)));

const SAO_PAULO = CATALOG[1]!;
const abroad = (id: number, timeZone: string): City => ({ id, name: `City ${id}`, latitude: 10, longitude: 20, timeZone });
const TOKYO = abroad(1850147, "Asia/Tokyo");
const KOLKATA = abroad(1275004, "Asia/Kolkata");

let hidden: boolean;
let stop: () => void;
let last: Snapshot;
const start = async (city = FORTALEZA) => {
  last = openSnapshot(city);
  stop = startUpdates(city, last, (snapshot) => (last = snapshot));
  await vi.advanceTimersByTimeAsync(0);
};
const pass = (time: number) => vi.advanceTimersByTimeAsync(time);
const setHidden = async (value: boolean) => {
  hidden = value;
  document.dispatchEvent(new Event("visibilitychange"));
  await pass(0);
};
const reconnect = async () => {
  window.dispatchEvent(new Event("online"));
  await pass(0);
};
const calls = () => fetchMock.mock.calls.length;

beforeEach(() => {
  vi.useFakeTimers({ now: NOON, toFake: ["Date", "setTimeout", "clearTimeout"] });
  vi.stubGlobal("fetch", fetchMock);
  fetchMock.mockReset().mockImplementation(ok);
  hidden = false;
  stop = () => {};
  vi.spyOn(document, "hidden", "get").mockImplementation(() => hidden);
  localStorage.clear();
});
afterEach(() => {
  stop();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("request", () => {
  it("asks only for what is shown, without cache, cookies or referrer", async () => {
    await start();
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe(weatherUrl(FORTALEZA));
    expect(Object.fromEntries(new URL(url).searchParams)).toEqual({
      latitude: "-3.73",
      longitude: "-38.52",
      current: "temperature_2m,weather_code,is_day",
      hourly: "temperature_2m,weather_code,is_day",
      daily: "sunrise,sunset",
      timezone: "America/Fortaleza",
      timeformat: "unixtime",
      temperature_unit: "celsius",
      forecast_days: "3",
    });
    expect(init).toMatchObject({ cache: "no-store", credentials: "omit", referrerPolicy: "no-referrer" });
  });
});

describe("regular updates", () => {
  it("fetches on startup and every 30 minutes", async () => {
    await start();
    expect(last).toMatchObject({ cached: false, status: "ready", weather: { fetchedAt: NOON } });
    await pass(30 * MINUTE - SECOND);
    expect(calls()).toBe(1);
    await pass(SECOND);
    expect(calls()).toBe(2);
    expect(last.weather!.fetchedAt).toBe(NOON + 30 * MINUTE);
  });

  it("stops while hidden and catches up on return", async () => {
    await start();
    await setHidden(true);
    await pass(5 * HOUR);
    expect(calls()).toBe(1);
    await setHidden(false);
    expect(calls()).toBe(2);
  });

  it("does not fetch on a quick return with good data, nor lose the timer", async () => {
    await start();
    await setHidden(true);
    await pass(10 * MINUTE);
    await setHidden(false);
    await reconnect();
    expect(calls()).toBe(1);
    await pass(20 * MINUTE);
    expect(calls()).toBe(2);
  });

  it.each([
    ["an unavailable estimate", () => answer(Date.now(), { temperature: null, code: null })],
    ["a stale estimate", () => answer(Date.now(), { time: Date.now() - 45 * MINUTE })],
    ["an incomplete window", () => answer(Date.now(), {}, (offset) => (offset === 9 ? { temperature: null, code: null } : {}))],
  ])("fetches on return with %s", async (_, body) => {
    fetchMock.mockImplementationOnce(async () => Response.json(body()));
    await start();
    await setHidden(true);
    expect(calls()).toBe(1);
    await setHidden(false);
    expect(calls()).toBe(2);
  });

  it("shares one request between simultaneous triggers", async () => {
    fetchMock.mockImplementation(never);
    await start();
    await setHidden(true);
    await setHidden(false);
    await reconnect();
    expect(calls()).toBe(1);
  });

  it("aborts and stays quiet after stopping", async () => {
    fetchMock.mockImplementation(never);
    await start();
    stop();
    expect(fetchMock.mock.calls[0]![1].signal!.aborted).toBe(true);
    await pass(HOUR);
    await reconnect();
    expect(calls()).toBe(1);
    expect(last.status).toBe("loading");
  });
});

describe("failures", () => {
  it.each([
    ["offline", offline],
    ["a server error", status(503)],
    ["an answer that is not JSON", () => Promise.resolve(new Response("<html>"))],
    ["an invalid answer", () => Promise.resolve(Response.json({ timezone: "GMT" }))],
  ])("keeps the last valid data and waits 1, 5, 15 and 30 minutes with %s", async (_, failure) => {
    await start();
    const { weather } = last;
    const stored = localStorage.getItem(CACHE_KEY);
    fetchMock.mockImplementation(failure);
    await pass(30 * MINUTE);
    expect(calls()).toBe(2);
    let expected = 2;
    for (const wait of [1, 5, 15, 30, 30]) {
      await pass(wait * MINUTE - SECOND);
      expect(calls()).toBe(expected);
      await pass(SECOND);
      expect(calls()).toBe(++expected);
    }
    expect(last).toEqual({ weather, cached: false, status: "failed" });
    expect(localStorage.getItem(CACHE_KEY)).toBe(stored);
    fetchMock.mockImplementation(ok);
    await pass(30 * MINUTE);
    expect(last).toMatchObject({ status: "ready", weather: { fetchedAt: Date.now() } });
    await pass(30 * MINUTE - SECOND);
    expect(calls()).toBe(expected + 1);
  });

  it("gives up after 10 seconds", async () => {
    fetchMock.mockImplementation(never);
    await start();
    await pass(10 * SECOND - 1);
    expect(last.status).toBe("loading");
    await pass(1);
    expect(last.status).toBe("failed");
  });

  it("respects the wait when the tab or the network comes back", async () => {
    fetchMock.mockImplementation(offline);
    await start();
    await pass(30 * SECOND);
    await setHidden(true);
    await setHidden(false);
    await reconnect();
    expect(calls()).toBe(1);
    await setHidden(true);
    await pass(2 * MINUTE);
    expect(calls()).toBe(1);
    await setHidden(false);
    expect(calls()).toBe(2);
  });

  it.each([
    ["without Retry-After", 429, undefined, 30],
    ["with a short Retry-After", 429, "60", 30],
    ["with a long Retry-After", 429, "7200", 120],
    ["with a date", 429, new Date(NOON + 45 * MINUTE).toUTCString(), 45],
    ["with an invalid Retry-After", 429, "soon", 30],
    ["for another client error", 400, undefined, 30],
  ])("waits %s (%i)", async (_, code, header, minutes) => {
    fetchMock.mockImplementation(status(code, header ? { "Retry-After": header } : undefined));
    await start();
    await reconnect();
    await pass(minutes * MINUTE - SECOND);
    expect(calls()).toBe(1);
    await pass(SECOND);
    expect(calls()).toBe(2);
  });
});

describe("request limit across reloads", () => {
  const reload = async () => {
    stop();
    await start();
  };
  const limited = (retryAfter?: string) => status(429, retryAfter ? { "Retry-After": retryAfter } : undefined);

  it.each([
    ["without Retry-After", undefined, 30],
    ["with a short Retry-After", "60", 30],
    ["with a long Retry-After", "7200", 120],
    ["with a date", new Date(NOON + 45 * MINUTE).toUTCString(), 45],
    ["with an invalid Retry-After", "soon", 30],
  ])("keeps the original deadline %s, with no stored weather", async (_, header, minutes) => {
    fetchMock.mockImplementation(limited(header));
    await start();
    await pass(10 * MINUTE);
    await reload();
    expect(last).toEqual({ weather: undefined, cached: false, status: "failed" });
    await reconnect();
    await setHidden(true);
    await setHidden(false);
    await pass((minutes - 10) * MINUTE - SECOND);
    await reload();
    expect(calls()).toBe(1);
    fetchMock.mockImplementation(ok);
    await pass(SECOND);
    expect(calls()).toBe(2);
    expect(last).toMatchObject({ cached: false, status: "ready", weather: { fetchedAt: NOON + minutes * MINUTE } });
    await pass(30 * MINUTE);
    expect(calls()).toBe(3);
  });

  it("keeps showing the last valid answer, aging, with its own times", async () => {
    await start();
    const { weather } = last;
    const stored = localStorage.getItem(CACHE_KEY);
    fetchMock.mockImplementation(limited("7200"));
    await pass(30 * MINUTE);
    expect(calls()).toBe(2);
    await reload();
    await pass(HOUR);
    await reconnect();
    expect(calls()).toBe(2);
    expect(last).toEqual({ weather, cached: true, status: "failed" });
    expect(localStorage.getItem(CACHE_KEY)).toBe(stored);
    expect(describeReading(last, Date.now(), ZONE)).toMatchObject({
      badges: ["Última estimativa do modelo", "Dados desatualizados", "Dados em cache"],
      validity: "Estimativa válida em 23/12 às 12:00",
      fetched: "Última busca: 23/12 às 12:00",
    });
  });

  it("fetches at once when the page opens after the deadline", async () => {
    fetchMock.mockImplementation(limited());
    await start();
    stop();
    vi.setSystemTime(NOON + 30 * MINUTE);
    fetchMock.mockImplementation(ok);
    await start();
    expect(calls()).toBe(2);
    expect(last.status).toBe("ready");
  });

  it("does not wake a hidden tab at the deadline", async () => {
    fetchMock.mockImplementation(limited());
    await start();
    await reload();
    await setHidden(true);
    await pass(HOUR);
    expect(calls()).toBe(1);
    await setHidden(false);
    expect(calls()).toBe(2);
  });

  it("keeps waiting after a reload even if the stored limit is then erased", async () => {
    fetchMock.mockImplementation(limited());
    await start();
    await reload();
    localStorage.clear();
    await reconnect();
    await pass(30 * MINUTE - SECOND);
    expect(calls()).toBe(1);
    await pass(SECOND);
    expect(calls()).toBe(2);
  });

  it("respects a limit that another tab received", async () => {
    await start();
    localStorage.setItem(LIMIT_KEY, JSON.stringify({ since: NOON, until: NOON + 2 * HOUR }));
    await pass(2 * HOUR - SECOND);
    expect(calls()).toBe(1);
    await pass(SECOND);
    expect(calls()).toBe(2);
  });

  it("does not shorten a later limit stored by another tab", async () => {
    fetchMock.mockImplementationOnce(() => {
      localStorage.setItem(LIMIT_KEY, JSON.stringify({ since: NOON, until: NOON + 2 * HOUR }));
      return limited()();
    });
    await start();
    await reload();
    await pass(2 * HOUR - SECOND);
    expect(calls()).toBe(1);
    await pass(SECOND);
    expect(calls()).toBe(2);
  });

  it.each([
    ["offline", offline],
    ["another client error", status(400)],
  ])("stores no limit for %s", async (_, failure) => {
    fetchMock.mockImplementation(failure);
    await start();
    expect(localStorage.getItem(LIMIT_KEY)).toBeNull();
    await reload();
    expect(calls()).toBe(2);
  });

  it.each([
    ["damaged text", "{"],
    ["null", "null"],
    ["no end", JSON.stringify({ since: NOON })],
    ["an end that is not a number", JSON.stringify({ since: NOON, until: "9999999999999" })],
    ["no start", JSON.stringify({ until: NOON + HOUR })],
    ["a start in the future", JSON.stringify({ since: NOON + 6 * MINUTE, until: NOON + HOUR })],
  ])("ignores a stored limit with %s and replaces it on the next 429", async (_, value) => {
    localStorage.setItem(LIMIT_KEY, value);
    fetchMock.mockImplementation(limited());
    await start();
    expect(calls()).toBe(1);
    await reload();
    expect(calls()).toBe(1);
  });

  it("waits in memory when storage fails, even for another city", async () => {
    // The wait lives in the module, so it must be over by the time of the other tests.
    vi.setSystemTime(NOON - 24 * HOUR);
    const blocked = () => {
      throw new DOMException("blocked", "SecurityError");
    };
    vi.stubGlobal("localStorage", { getItem: blocked, setItem: blocked });
    fetchMock.mockImplementation(limited("7200"));
    await start();
    await reconnect();
    await pass(HOUR);
    stop();
    await start(SAO_PAULO);
    expect(last.status).toBe("failed");
    await pass(HOUR - SECOND);
    expect(calls()).toBe(1);
    await pass(SECOND);
    expect(calls()).toBe(2);
  });
});

describe("cache", () => {
  const store = (fetchedAt: number) => writeCache(FORTALEZA, parseWeather(answer(fetchedAt), fetchedAt, ZONE)!, fetchedAt);

  it("never renews the data by reading it", async () => {
    store(NOON);
    const stored = localStorage.getItem(CACHE_KEY);
    fetchMock.mockImplementation(offline);
    for (const age of [10 * MINUTE, 40 * MINUTE, 4 * HOUR]) {
      vi.setSystemTime(NOON + age);
      await start();
      expect(last).toMatchObject({ cached: true, status: "failed", weather: { fetchedAt: NOON, current: { time: NOON } } });
      stop();
    }
    expect(localStorage.getItem(CACHE_KEY)).toBe(stored);
  });

  it("opens with the stored answer and replaces it after a valid one", async () => {
    store(NOON - HOUR);
    expect(openSnapshot(FORTALEZA)).toMatchObject({ cached: true, status: "loading" });
    await start();
    expect(last).toMatchObject({ cached: false, weather: { fetchedAt: NOON } });
    expect(readCache(FORTALEZA, NOON)!.fetchedAt).toBe(NOON);
  });

  it("keeps a later answer stored by another tab", async () => {
    fetchMock.mockImplementationOnce(async () => {
      const response = await ok();
      return Object.assign(response, {
        json: async () => {
          store(NOON + SECOND);
          return answer(NOON);
        },
      });
    });
    await start();
    expect(last).toMatchObject({ cached: true, weather: { fetchedAt: NOON + SECOND } });
    expect(readCache(FORTALEZA, NOON)!.fetchedAt).toBe(NOON + SECOND);
  });

  it.each([
    ["damaged text", () => "{"],
    ["another version", (entry: string) => entry.replace('"version":1', '"version":2')],
    ["invalid content", (entry: string) => entry.replace(/"temperature":[\d.]+/, '"temperature":"x"')],
    ["a fetch from the future", (entry: string) => entry.replace(/"fetchedAt":\d+/, `"fetchedAt":${NOON + 6 * MINUTE}`)],
  ])("ignores %s and still stores a new answer", async (_, damage) => {
    store(NOON);
    localStorage.setItem(CACHE_KEY, damage(localStorage.getItem(CACHE_KEY)!));
    expect(openSnapshot(FORTALEZA).weather).toBeUndefined();
    await start();
    expect(readCache(FORTALEZA, NOON)!.fetchedAt).toBe(NOON);
  });

  it("accepts a stored fetch up to 5 minutes ahead", () => {
    store(NOON + 5 * MINUTE);
    expect(readCache(FORTALEZA, NOON)).toBeDefined();
  });

  it("continues in memory when storage fails", async () => {
    const blocked = () => {
      throw new DOMException("blocked", "SecurityError");
    };
    vi.stubGlobal("localStorage", { getItem: blocked, setItem: blocked });
    await start();
    expect(last).toMatchObject({ status: "ready", cached: false, weather: { fetchedAt: NOON } });
  });
});

describe("several cities", () => {
  /** Answers with the timezone of the request, as the API does. */
  const anywhere = (url: string) => {
    const timezone = new URL(url).searchParams.get("timezone")!;
    return Promise.resolve(Response.json({ ...answer(Date.now()), timezone }));
  };
  const visit = async (city: City) => {
    stop();
    await start(city);
  };
  const stored = () => Object.keys(localStorage).filter((key) => !key.includes("limit")).sort();

  it("asks for the coordinates and the timezone of each city", async () => {
    fetchMock.mockImplementation(anywhere);
    for (const city of [...CATALOG, TOKYO]) {
      await visit(city);
      expect(last.status).toBe("ready");
      const { searchParams } = new URL(fetchMock.mock.lastCall![0]);
      expect(Object.fromEntries(searchParams)).toMatchObject({
        latitude: String(city.latitude),
        longitude: String(city.longitude),
        timezone: city.timeZone,
      });
    }
  });

  it("opens each city offline with its own answer, and none for a city never fetched", async () => {
    fetchMock.mockImplementation(anywhere);
    await visit(FORTALEZA);
    await pass(MINUTE);
    await visit(SAO_PAULO);
    fetchMock.mockImplementation(offline);
    await visit(FORTALEZA);
    expect(last).toMatchObject({ cached: true, status: "failed", weather: { fetchedAt: NOON } });
    await visit(SAO_PAULO);
    expect(last).toMatchObject({ cached: true, status: "failed", weather: { fetchedAt: NOON + MINUTE } });
    await visit(TOKYO);
    expect(last).toEqual({ weather: undefined, cached: false, status: "failed" });
  });

  it("keeps the answers of the catalog and of the last city from the search only", async () => {
    fetchMock.mockImplementation(anywhere);
    localStorage.setItem("another-app", "x");
    for (const city of [...CATALOG, TOKYO]) await visit(city);
    expect(stored()).toEqual(["another-app", CACHE_KEY, ...CATALOG.slice(1).map(cacheKey), cacheKey(TOKYO)].sort());
    fetchMock.mockImplementation(offline);
    await visit(KOLKATA);
    // Nothing takes the place of the old answer before there is a new one.
    expect(stored()).toContain(cacheKey(TOKYO));
    fetchMock.mockImplementation(anywhere);
    await visit(KOLKATA);
    expect(stored()).toEqual(["another-app", CACHE_KEY, ...CATALOG.slice(1).map(cacheKey), cacheKey(KOLKATA)].sort());
  });

  it("neither shows nor stores an answer that arrives after leaving the city", async () => {
    let arrive!: (response: Response) => void;
    fetchMock.mockImplementationOnce(() => new Promise((resolve) => (arrive = resolve)));
    const seen = vi.fn();
    const leave = startUpdates(TOKYO, openSnapshot(TOKYO), seen);
    leave();
    arrive(Response.json({ ...answer(NOON), timezone: TOKYO.timeZone }));
    await pass(0);
    expect(seen).not.toHaveBeenCalled();
    expect(stored()).toEqual([]);
  });

  it("holds a 429 for every city, across switches and reloads, and keeps the caches", async () => {
    fetchMock.mockImplementation(anywhere);
    await visit(SAO_PAULO);
    fetchMock.mockImplementation(status(429, { "Retry-After": "7200" }));
    await visit(FORTALEZA);
    expect(calls()).toBe(2);
    for (const city of [SAO_PAULO, TOKYO, FORTALEZA, SAO_PAULO]) await visit(city);
    expect(last).toMatchObject({ cached: true, status: "failed", weather: { fetchedAt: NOON } });
    await pass(2 * HOUR - SECOND);
    expect(calls()).toBe(2);
    fetchMock.mockImplementation(anywhere);
    await pass(SECOND);
    expect(calls()).toBe(3);
    expect(last.status).toBe("ready");
  });

  it("obeys for every city the longer deadline stored by the previous version", async () => {
    localStorage.setItem("daily-pixel:weather:fortaleza:limit:v1", JSON.stringify({ since: NOON, until: NOON + 3 * HOUR }));
    await visit(TOKYO);
    await pass(3 * HOUR - SECOND);
    expect(calls()).toBe(0);
    await pass(SECOND);
    expect(calls()).toBe(1);
  });

  it("keeps the last valid answer when the timezone is another one", async () => {
    fetchMock.mockImplementation(anywhere);
    await visit(TOKYO);
    const { weather } = last;
    fetchMock.mockImplementation(ok);
    await pass(30 * MINUTE);
    expect(last).toEqual({ weather, cached: false, status: "failed" });
  });
});
