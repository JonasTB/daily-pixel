/** Everything is computed in milliseconds and shown in Fortaleza time, whatever the device timezone is. */
export const TIME_ZONE = "America/Fortaleza";
export const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;

const day = new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit" });
const date = new Intl.DateTimeFormat("pt-BR", { timeZone: TIME_ZONE, day: "2-digit", month: "2-digit" });
const clock = new Intl.DateTimeFormat("pt-BR", {
  timeZone: TIME_ZONE,
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** Identifies the local day, including the year. */
export const localDay = (time: number) => day.format(time);
export const formatDate = (time: number) => date.format(time);
export const formatTime = (time: number) => clock.format(time);
export const formatInstant = (time: number) => `${formatDate(time)} às ${formatTime(time)}`;
