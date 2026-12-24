/** Keeps the app's files for offline use. Production only: in development, the files change all the time. */
export function registerWorker() {
  if (!import.meta.env.PROD || !("serviceWorker" in navigator)) return;
  navigator.serviceWorker
    // A new release waits until every window of the previous one is closed.
    .register("./sw.js", { scope: "./", updateViaCache: "none" })
    // The app works without it, only not offline.
    .catch((error) => console.warn("Uso sem internet indisponível:", error));
}
