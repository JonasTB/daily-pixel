export const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;

/** Shows instants in the time of one city, whatever the device timezone is. */
export interface LocalTime {
  /** Identifies the local day, as year-month-day. */
  day(time: number): string;
  date(time: number): string;
  time(time: number): string;
  /** Tells apart the hours that a clock change shows twice. Undefined for all the others. */
  repeated(time: number): string | undefined;
}

function createLocalTime(timeZone: string): LocalTime {
  const day = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" });
  const date = new Intl.DateTimeFormat("pt-BR", { timeZone, day: "2-digit", month: "2-digit" });
  const clock = new Intl.DateTimeFormat("pt-BR", { timeZone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  const shown = (time: number) => `${day.format(time)} ${clock.format(time)}`;
  return {
    day: (time) => day.format(time),
    date: (time) => date.format(time),
    time: (time) => clock.format(time),
    repeated(time) {
      // Clocks go back one hour, or half an hour in Lord Howe.
      if (![-60, -30, 30, 60].some((minutes) => shown(time + minutes * MINUTE) === shown(time))) return;
      return new Intl.DateTimeFormat("en-US", { timeZone, timeZoneName: "shortOffset" })
        .formatToParts(time)
        .find((part) => part.type === "timeZoneName")?.value;
    },
  };
}

const created = new Map<string, LocalTime>();

export function localTime(timeZone: string): LocalTime {
  const local = created.get(timeZone) ?? createLocalTime(timeZone);
  created.set(timeZone, local);
  return local;
}
