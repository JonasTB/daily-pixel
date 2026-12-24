/*
 * Retires the offline copy: published as sw.js, it replaces the worker, removes the app's file caches and
 * unregisters itself. The chosen city and the forecasts (localStorage) and the caches of other apps stay.
 */
const PREFIX = `daily-pixel|${self.registration.scope}|`;

async function retire() {
  const names = await caches.keys();
  await Promise.all(names.filter((name) => name.startsWith(PREFIX)).map((name) => caches.delete(name)));
  await self.registration.unregister();
}

// Unlike a normal release, it does not wait: open windows already have their files.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(retire()));
