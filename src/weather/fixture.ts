import { DAY, HOUR, MINUTE } from "./time";

/** Synthetic answers for the tests, in the format of the Open-Meteo Forecast API. */
export const NOON = Date.UTC(2026, 11, 23, 15); // 12:00 in Fortaleza.
/** Where the synthetic answers are for, unless a test says otherwise. */
export const ZONE = "America/Fortaleza";

interface Hour {
  temperature?: number | null;
  code?: number | null;
  isDay?: number | null;
}

/** An answer for a request made at `now`. `hourAt` customizes hours by their distance from now. */
export function answer(
  now: number,
  current: Hour & { time?: number } = {},
  hourAt: (offset: number) => Hour = () => ({}),
  place = { timezone: ZONE, offset: -3 * HOUR },
) {
  // The API counts the whole answer with the offset of the moment, even across a clock change.
  const midnight = Math.floor((now + place.offset) / DAY) * DAY - place.offset;
  const times = Array.from({ length: 72 }, (_, i) => midnight + i * HOUR);
  const days = [0, 1, 2].map((i) => midnight + i * DAY);
  const daylight = (time: number) => Number((time - midnight) % DAY >= 6 * HOUR && (time - midnight) % DAY < 18 * HOUR);
  const hours = times.map((time) => ({
    temperature: 27.4,
    code: 0,
    isDay: daylight(time),
    ...hourAt(Math.floor((time - midnight) / HOUR) - Math.floor((now - midnight) / HOUR)),
  }));
  const units = { time: "unixtime", temperature_2m: "°C", weather_code: "wmo code", is_day: "" };
  const seconds = (time: number) => time / 1000;
  return {
    timezone: place.timezone,
    current_units: { ...units, interval: "seconds" },
    current: {
      time: seconds(current.time ?? now),
      interval: 900,
      temperature_2m: current.temperature === undefined ? 29.6 : current.temperature,
      weather_code: current.code === undefined ? 1 : current.code,
      is_day: current.isDay === undefined ? daylight(now) : current.isDay,
    },
    hourly_units: units,
    hourly: {
      time: times.map(seconds),
      temperature_2m: hours.map((hour) => hour.temperature),
      weather_code: hours.map((hour) => hour.code),
      is_day: hours.map((hour) => hour.isDay),
    },
    daily_units: { time: "unixtime", sunrise: "unixtime", sunset: "unixtime" },
    daily: {
      time: days.map(seconds),
      sunrise: days.map((day) => seconds(day + 5 * HOUR + 22 * MINUTE)),
      sunset: days.map((day) => seconds(day + 17 * HOUR + 43 * MINUTE)),
    },
  };
}
