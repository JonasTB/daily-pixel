export const FRAME_MS = 1000 / 30;
/** Fixed instant shown when the user prefers reduced motion. */
export const STILL_TIME = 12;

export type DrawFrame = (seconds: number, still: boolean) => void;

/**
 * Calls `draw` at up to 30 fps. Stops while the tab is hidden and draws a
 * single still frame under prefers-reduced-motion, reacting to live changes.
 */
export function startLoop(draw: DrawFrame) {
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let request = 0;
  let last = 0;
  let seconds = STILL_TIME;

  const tick = (now: number) => {
    request = requestAnimationFrame(tick);
    const elapsed = now - last;
    if (elapsed < FRAME_MS - 1) return;
    last = now;
    seconds += Math.min(elapsed, 100) / 1000;
    draw(seconds, false);
  };

  const sync = () => {
    cancelAnimationFrame(request);
    if (motion.matches) draw(STILL_TIME, true);
    else if (!document.hidden) {
      last = performance.now();
      request = requestAnimationFrame(tick);
    }
  };

  motion.addEventListener("change", sync);
  document.addEventListener("visibilitychange", sync);
  sync();

  return {
    /** Redraws after an input change when no animation frame would do it. */
    refresh() {
      if (motion.matches) draw(STILL_TIME, true);
    },
    stop() {
      cancelAnimationFrame(request);
      motion.removeEventListener("change", sync);
      document.removeEventListener("visibilitychange", sync);
    },
  };
}
