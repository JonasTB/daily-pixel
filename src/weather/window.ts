import { conditionOf } from "./conditions";
import { isExpired } from "./freshness";
import type { Sample, Weather } from "./model";
import { DAY, HOUR, localTime, MINUTE } from "./time";

export interface UpcomingHour {
  time: number;
  /** On the next civil day of the city. */
  tomorrow: boolean;
  /** After tomorrow: a day shortened by a clock change fits inside the window. */
  later: boolean;
  /** Missing when the answer does not cover this hour. */
  sample?: Sample;
}

const hasValue = (sample: Sample | undefined) =>
  sample !== undefined && (sample.temperature !== null || conditionOf(sample.code) !== undefined);

/** The 24 hours of the series after `now`, never including `now` itself. */
export function upcoming(weather: Weather | undefined, now: number, timeZone: string): UpcomingHour[] {
  const local = localTime(timeZone);
  const today = local.day(now);
  const nextDay = new Date(Date.parse(today) + DAY).toISOString().slice(0, 10);
  // Not every city is a whole number of hours away from UTC: the series, or else the local clock, sets the minutes.
  const origin = weather?.hourly[0]!.time ?? now - (now % MINUTE) - Number(local.time(now).slice(3)) * MINUTE;
  const first = origin + (Math.floor((now - origin) / HOUR) + 1) * HOUR;
  return Array.from({ length: 24 }, (_, i) => {
    const time = first + i * HOUR;
    const day = local.day(time);
    const sample = weather?.hourly.find((candidate) => candidate.time === time);
    return {
      time,
      tomorrow: day === nextDay,
      later: day > nextDay,
      sample: hasValue(sample) ? sample : undefined,
    };
  });
}

/** The current estimate while it is valid. An hourly forecast never takes its place. */
export function currentSample(weather: Weather | undefined, now: number): Sample | undefined {
  const current = weather?.current;
  return current && hasValue(current) && !isExpired(current.time, now) ? current : undefined;
}
