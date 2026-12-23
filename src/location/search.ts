import { readLimit } from "../weather/cache";
import { fetchJson } from "../weather/request";
import { type City, toCity } from "./city";

const MAX_RESULTS = 5;

export type SearchOutcome =
  | { cities: City[] }
  | { failed: true }
  /** No request is accepted before this instant, neither here nor for the forecast. */
  | { limitedUntil: number };

const searchUrl = (name: string) =>
  `https://geocoding-api.open-meteo.com/v1/search?${new URLSearchParams({
    name,
    language: "pt",
    count: String(MAX_RESULTS),
  })}`;

/** Undefined when the answer is not as agreed. Unusable entries are left out. */
function parseCities(body: unknown): City[] | undefined {
  if (typeof body !== "object" || body === null || Array.isArray(body)) return;
  // An answer without the field is how the API says that nothing was found.
  const { error, results = [] } = body as { error?: unknown; results?: unknown };
  if (error || !Array.isArray(results)) return;
  const cities = new Map<number, City>();
  const looks = results.map((result) => [result?.name, result?.admin1, result?.country].join());
  results.forEach((result, index) => {
    // Two cities can share name, state and country: only then the municipality tells them apart.
    const isTwin = looks.filter((look) => look === looks[index]).length > 1;
    const region = isTwin
      ? [result?.admin2, result?.admin1].filter((label) => typeof label === "string").join(" · ")
      : result?.admin1;
    const city = toCity({ ...result, region, timeZone: result?.timezone });
    if (city && !cities.has(city.id)) cities.set(city.id, city);
  });
  return [...cities.values()].slice(0, MAX_RESULTS);
}

export async function searchCities(name: string, controller: AbortController): Promise<SearchOutcome> {
  const now = Date.now();
  const limit = readLimit(now);
  if (limit > now) return { limitedUntil: limit };
  const answer = await fetchJson(searchUrl(name), controller);
  if (!("body" in answer)) return answer.limited ? { limitedUntil: readLimit(Date.now()) } : { failed: true };
  const cities = parseCities(answer.body);
  return cities ? { cities } : { failed: true };
}
