import { HOUR, MINUTE } from "./time";

export const STALE_AFTER = 30 * MINUTE;
export const EXPIRED_AFTER = 3 * HOUR;
/** Difference accepted between the device clock and the source. */
export const CLOCK_SKEW = 5 * MINUTE;

export const isFuture = (instant: number, now: number) => instant - now > CLOCK_SKEW;
/** Age is zero for instants slightly ahead of the device clock. */
export const isStale = (instant: number, now: number) => isFuture(instant, now) || now - instant >= STALE_AFTER;
export const isExpired = (instant: number, now: number) => isFuture(instant, now) || now - instant >= EXPIRED_AFTER;
