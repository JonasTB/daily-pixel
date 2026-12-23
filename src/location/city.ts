export interface City {
  /** GeoNames identifier, as returned by the Open-Meteo Geocoding API. */
  id: number;
  name: string;
  region?: string;
  country?: string;
  latitude: number;
  longitude: number;
  /** IANA name. */
  timeZone: string;
}

/** Its weather coordinates predate the catalog and match the forecasts already cached under its original key. */
export const FORTALEZA: City = {
  id: 3399415, name: "Fortaleza", region: "Ceará", country: "Brasil",
  latitude: -3.73, longitude: -38.52, timeZone: "America/Fortaleza",
};

/** Always available, even offline. The first one is the default. */
export const CATALOG: readonly City[] = [
  FORTALEZA,
  {
    id: 3448439, name: "São Paulo", region: "São Paulo", country: "Brasil",
    latitude: -23.5475, longitude: -46.63611, timeZone: "America/Sao_Paulo",
  },
  {
    id: 3663517, name: "Manaus", region: "Amazonas", country: "Brasil",
    latitude: -3.10194, longitude: -60.025, timeZone: "America/Manaus",
  },
  {
    id: 3662574, name: "Rio Branco", region: "Acre", country: "Brasil",
    latitude: -9.97472, longitude: -67.81, timeZone: "America/Rio_Branco",
  },
];

const MAX_TEXT = 200;
const isText = (value: unknown): value is string =>
  typeof value === "string" && value.trim() !== "" && value.length <= MAX_TEXT;
const isWithin = (value: unknown, limit: number): value is number =>
  Number.isFinite(value) && Math.abs(value as number) <= limit;

function isTimeZone(value: unknown): value is string {
  // Intl also accepts bare offsets such as "+03:00", which know nothing about daylight saving time.
  if (!isText(value) || !/^[a-z]/i.test(value)) return false;
  try {
    new Intl.DateTimeFormat("en", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

/** The same check serves search results and the stored city. Optional labels are dropped when unusable. */
export function toCity(raw: { [key in keyof City]?: unknown }): City | undefined {
  const { id, name, region, country, latitude, longitude, timeZone } = raw;
  if (!Number.isSafeInteger(id) || (id as number) <= 0) return;
  const known = CATALOG.find((city) => city.id === id);
  if (known) return known;
  if (!isText(name) || !isWithin(latitude, 90) || !isWithin(longitude, 180) || !isTimeZone(timeZone)) return;
  return {
    id: id as number,
    name,
    ...(isText(region) && { region }),
    ...(isText(country) && { country }),
    latitude,
    longitude,
    timeZone,
  };
}

export const CITY_KEY = "daily-pixel:city:v1";
const VERSION = 1;
const ORIGINS = ["catalog", "search"];

/** The last selected city, or Fortaleza when there is none that can be used. */
export function loadCity(): City {
  try {
    const entry = JSON.parse(localStorage.getItem(CITY_KEY) ?? "null");
    if (entry?.version !== VERSION || !ORIGINS.includes(entry.origin)) return FORTALEZA;
    return toCity(entry.city) ?? FORTALEZA;
  } catch {
    return FORTALEZA; // Storage blocked or entry damaged.
  }
}

export function saveCity(city: City) {
  const origin = CATALOG.includes(city) ? "catalog" : "search";
  try {
    localStorage.setItem(CITY_KEY, JSON.stringify({ version: VERSION, origin, city }));
  } catch {
    // Storage full or blocked: the selection still lives in memory.
  }
}
