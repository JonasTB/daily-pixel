import { conditionOf } from "./conditions";
import { isExpired } from "./freshness";
import type { Sample, Weather } from "./model";
import { HOUR, localDay } from "./time";

export interface UpcomingHour {
  time: number;
  tomorrow: boolean;
  /** Missing when the answer does not cover this hour. */
  sample?: Sample;
}

const hasValue = (sample: Sample | undefined) =>
  sample !== undefined && (sample.temperature !== null || conditionOf(sample.code) !== undefined);

/** The 24 full hours after `now`, never including `now` itself. */
export function upcoming(weather: Weather | undefined, now: number): UpcomingHour[] {
  const today = localDay(now);
  // Fortaleza is a whole number of hours away from UTC, so UTC hours are local hours.
  const first = (Math.floor(now / HOUR) + 1) * HOUR;
  return Array.from({ length: 24 }, (_, i) => {
    const time = first + i * HOUR;
    const sample = weather?.hourly.find((candidate) => candidate.time === time);
    return { time, tomorrow: localDay(time) !== today, sample: hasValue(sample) ? sample : undefined };
  });
}

/** The current estimate while it is valid. An hourly forecast never takes its place. */
export function currentSample(weather: Weather | undefined, now: number): Sample | undefined {
  const current = weather?.current;
  return current && hasValue(current) && !isExpired(current.time, now) ? current : undefined;
}
