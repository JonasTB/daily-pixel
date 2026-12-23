import { HOUR, MINUTE } from "./time";

/** Synthetic answers for the tests, in the format of the Open-Meteo Forecast API. */
export const NOON = Date.UTC(2026, 11, 23, 15); // 12:00 in Fortaleza.
const DAY = 24 * HOUR;

interface Hour {
  temperature?: number | null;
  code?: number | null;
  isDay?: number | null;
}

/** An answer for a request made at `now`. `hourAt` customizes hours by their distance from now. */
export function answer(now: number, current: Hour & { time?: number } = {}, hourAt: (offset: number) => Hour = () => ({})) {
  const midnight = Math.floor((now - 3 * HOUR) / DAY) * DAY + 3 * HOUR;
  const times = Array.from({ length: 72 }, (_, i) => midnight + i * HOUR);
  const days = [0, 1, 2].map((i) => midnight + i * DAY);
  const daylight = (time: number) => Number((time - midnight) % DAY >= 6 * HOUR && (time - midnight) % DAY < 18 * HOUR);
  const hours = times.map((time) => ({
    temperature: 27.4,
    code: 0,
    isDay: daylight(time),
    ...hourAt(Math.floor(time / HOUR) - Math.floor(now / HOUR)),
  }));
  const units = { time: "unixtime", temperature_2m: "°C", weather_code: "wmo code", is_day: "" };
  const seconds = (time: number) => time / 1000;
  return {
    timezone: "America/Fortaleza",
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
