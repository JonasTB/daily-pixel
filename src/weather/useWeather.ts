import { useEffect, useState } from "react";
import type { City } from "../location/city";
import { openSnapshot, type Snapshot, startUpdates } from "./updates";

/** The latest weather of a city and a clock, so that labels keep aging even when no new answer arrives. */
export function useWeather(city: City) {
  /** Tied to its city, so one city's weather never appears under another's name. */
  const [state, setState] = useState<{ city: City; snapshot: Snapshot }>(() => ({ city, snapshot: openSnapshot(city) }));
  const [now, setNow] = useState(Date.now);

  let { snapshot } = state;
  if (state.city !== city) {
    snapshot = openSnapshot(city);
    setState({ city, snapshot });
  }

  // The first snapshot is only the starting point; later ones come from the updates themselves.
  useEffect(() => startUpdates(city, openSnapshot(city), (next) => setState({ city, snapshot: next })), [city]);

  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | undefined;
    const tick = () => setNow(Date.now());
    const follow = () => {
      clearInterval(timer);
      if (document.hidden) return;
      tick();
      timer = setInterval(tick, 1000);
    };
    follow();
    document.addEventListener("visibilitychange", follow);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", follow);
    };
  }, []);

  return { snapshot, now };
}
