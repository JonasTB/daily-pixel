/*
 * Offline copy of the app's own files. scripts/build-worker.mjs puts RELEASE before this code:
 * { version, files: { "./": sha256, "./assets/…": sha256, … } }, where "./" is the page.
 * Everything else, such as Open-Meteo, never passes through here.
 */
const PREFIX = `daily-pixel|${self.registration.scope}|`;
const CACHE = PREFIX + RELEASE.version;
const DIGESTS = new Map(
  Object.entries(RELEASE.files).map(([path, digest]) => [new URL(path, self.registration.scope).href, digest]),
);

/** Gets a file from the server and refuses anything but the exact bytes of this release. */
async function download(url) {
  const response = await fetch(url, { cache: "reload", redirect: "error", credentials: "same-origin" });
  if (response.status !== 200 || response.redirected) throw new Error(`Unexpected answer: ${url}`);
  const bytes = await response.arrayBuffer();
  const digest = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
  if (digest !== DIGESTS.get(url)) throw new Error(`Not from this release: ${url}`);
  const headers = new Headers(response.headers);
  // The bytes are already decoded, and one address always has one content.
  for (const name of ["Content-Encoding", "Content-Length", "Vary"]) headers.delete(name);
  return new Response(bytes, { headers });
}

const stored = (url) => caches.match(url, { cacheName: CACHE, ignoreVary: true });

/** All or nothing. The active release has another cache, unless its content is exactly the same. */
async function install() {
  const existed = await caches.has(CACHE);
  try {
    const cache = await caches.open(CACHE);
    const files = await Promise.all(
      [...DIGESTS.keys()].map(async (url) => ((await stored(url)) ? undefined : { url, response: await download(url) })),
    );
    // Nothing is written before every file is here and checked.
    for (const file of files) if (file) await cache.put(file.url, file.response);
  } catch (error) {
    if (!existed) await caches.delete(CACHE);
    throw error;
  }
}

/** Runs only when no window uses the previous release anymore. */
async function removeOldReleases() {
  const names = await caches.keys();
  // One of these may belong to a newer release, still downloading or just installed: its activation cleans up.
  // Checked after the list, so a release that appears in it is already in one of the two states.
  if (self.registration.installing || self.registration.waiting) return;
  await Promise.all(names.filter((name) => name.startsWith(PREFIX) && name !== CACHE).map((name) => caches.delete(name)));
}

/** The address of the file in this release, or undefined for what must follow its normal way. */
function fileOf({ method, mode, url }) {
  if (method !== "GET") return;
  const address = new URL(url);
  address.hash = "";
  if (mode === "navigate") {
    address.search = "";
    if (address.href === new URL("index.html", self.registration.scope).href) return self.registration.scope;
  }
  return DIGESTS.has(address.href) ? address.href : undefined;
}

const UNAVAILABLE = `<!doctype html><html lang="pt-BR"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><title>Daily Pixel</title>
<body style="margin:0;padding:80px 24px;font:16px/1.5 ui-monospace,monospace;color:#fff6e2;background:#0d1430">
<p>Faltam arquivos do Daily Pixel neste aparelho.</p><p>Com internet, feche o app e abra de novo.</p>`;

async function answer(url, navigation) {
  try {
    // A file that the browser discarded comes from the server, verified, and is not stored again.
    return (await stored(url).catch(() => undefined)) ?? (await download(url));
  } catch {
    // Better an explicit failure than files of two releases together.
    if (!navigation) return Response.error();
    return new Response(UNAVAILABLE, { status: 503, headers: { "Content-Type": "text/html; charset=utf-8" } });
  }
}

self.addEventListener("install", (event) => event.waitUntil(install()));
self.addEventListener("activate", (event) => event.waitUntil(removeOldReleases()));
self.addEventListener("fetch", (event) => {
  const url = fileOf(event.request);
  if (url) event.respondWith(answer(url, event.request.mode === "navigate"));
});
