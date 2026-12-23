import { useEffect, useState } from "react";
import { openSnapshot, startUpdates } from "./updates";

/** The latest weather and a clock, so that labels keep aging even when no new answer arrives. */
export function useWeather() {
  const [snapshot, setSnapshot] = useState(openSnapshot);
  const [now, setNow] = useState(Date.now);

  // The first snapshot is only the starting point; later ones come from the updates themselves.
  useEffect(() => startUpdates(openSnapshot(), setSnapshot), []);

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
