import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { hasGlyphs } from "../PixelText";
import { CATALOG, CITY_KEY, type City, FORTALEZA, loadCity, saveCity, toCity } from "./city";

const TOKYO: City = {
  id: 1850147, name: "Tóquio", region: "Tóquio", country: "Japão",
  latitude: 35.6895, longitude: 139.69171, timeZone: "Asia/Tokyo",
};

beforeEach(() => localStorage.clear());
afterEach(() => vi.unstubAllGlobals());

describe("toCity", () => {
  it("keeps the name exactly as received", () => {
    for (const name of ["東京", "القاهرة", "São José dos Campos", "Xi'an", " Ñuñoa"]) {
      expect(toCity({ ...TOKYO, name })!.name).toBe(name);
    }
  });

  it.each<[string, object]>([
    ["no id", { id: undefined }],
    ["a text id", { id: "1850147" }],
    ["a zero id", { id: 0 }],
    ["a negative id", { id: -1 }],
    ["a fractional id", { id: 1.5 }],
    ["no name", { name: undefined }],
    ["a blank name", { name: "  " }],
    ["an endless name", { name: "a".repeat(201) }],
    ["a text latitude", { latitude: "35" }],
    ["an infinite latitude", { latitude: Number.POSITIVE_INFINITY }],
    ["a latitude out of range", { latitude: 90.1 }],
    ["a longitude out of range", { longitude: -180.1 }],
    ["no coordinates", { latitude: undefined, longitude: undefined }],
    ["no timezone", { timeZone: undefined }],
    ["an unknown timezone", { timeZone: "Asia/Atlantis" }],
    ["a bare offset", { timeZone: "+09:00" }],
  ])("discards a city with %s", (_, change) => {
    expect(toCity({ ...TOKYO, ...change })).toBeUndefined();
  });

  it("drops only the optional labels that cannot be used", () => {
    const { region: _, country: __, ...bare } = TOKYO;
    expect(toCity({ ...TOKYO, region: undefined, country: 5 })).toEqual(bare);
    expect(toCity({ ...TOKYO, region: "a".repeat(201), country: "" })).toEqual(bare);
  });

  it("uses the catalog entry for a city of the catalog", () => {
    expect(toCity({ ...TOKYO, id: FORTALEZA.id })).toBe(FORTALEZA);
  });
});

describe("last city", () => {
  it("starts in Fortaleza", () => {
    expect(loadCity()).toBe(FORTALEZA);
  });

  it.each([...CATALOG, TOKYO])("restores $name", (city) => {
    saveCity(city);
    expect(loadCity()).toEqual(city);
    expect(JSON.parse(localStorage.getItem(CITY_KEY)!)).toEqual({
      version: 1,
      origin: city === TOKYO ? "search" : "catalog",
      city,
    });
  });

  it.each([
    ["damaged text", () => "{"],
    ["null", () => "null"],
    ["a list", () => "[]"],
    ["no city", () => '{"version":1,"origin":"search"}'],
    ["another version", (entry: string) => entry.replace('"version":1', '"version":2')],
    ["another origin", (entry: string) => entry.replace('"search"', '"gps"')],
    ["an unknown timezone", (entry: string) => entry.replace("Asia/Tokyo", "Asia/Atlantis")],
    ["impossible coordinates", (entry: string) => entry.replace("35.6895", "356.895")],
  ])("falls back to Fortaleza with %s", (_, damage) => {
    saveCity(TOKYO);
    localStorage.setItem(CITY_KEY, damage(localStorage.getItem(CITY_KEY)!));
    expect(loadCity()).toBe(FORTALEZA);
  });

  it("survives blocked storage", () => {
    const blocked = () => {
      throw new DOMException("blocked", "SecurityError");
    };
    vi.stubGlobal("localStorage", { getItem: blocked, setItem: blocked });
    expect(() => saveCity(TOKYO)).not.toThrow();
    expect(loadCity()).toBe(FORTALEZA);
  });
});

describe("hasGlyphs", () => {
  it.each(["Fortaleza", "São Paulo", "Guarujá-Açu", "Três Corações", "Ñuñoa"])("draws %s", (name) => {
    expect(hasGlyphs(name)).toBe(true);
  });

  it.each(["Zürich", "Xi'an", "Weißenfels", "Diyarbakır", "İzmir", "Łódź", "東京", "القاهرة", "Nîmes!"])(
    "leaves %s to the system font",
    (name) => {
      expect(hasGlyphs(name)).toBe(false);
    },
  );
});
