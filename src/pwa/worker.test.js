// @vitest-environment node
import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createHash } from "node:crypto";
import { buildWorker } from "../../scripts/build-worker.mjs";

const SCOPE = "https://host.test/daily-pixel/";
const CLEANUP = readFileSync(new URL("cleanup.js", import.meta.url), "utf8");
const at = (path) => new URL(path, SCOPE).href;

/** The published files, by address. A test may replace an answer with its own function. */
let server;
/** Requests that the worker made. */
let requests;
let caches;
/** What the browser shares between the workers of the app: which one is installing and which one waits. */
let registration;

function fakeCaches() {
  const all = new Map();
  // As in the browser, a cache that was deleted still accepts files, but nobody finds them.
  const open = (files) => ({
    put: async (url, response) => {
      if (response.headers.get("Vary") === "*") throw new TypeError("Vary: *");
      files.set(url, { response, body: await response.clone().text() });
    },
  });
  return {
    all,
    has: async (name) => all.has(name),
    keys: async () => [...all.keys()],
    delete: async (name) => all.delete(name),
    open: async (name) => {
      if (!all.has(name)) all.set(name, new Map());
      return open(all.get(name));
    },
    match: async (url, { cacheName }) => all.get(cacheName)?.get(url)?.response.clone(),
  };
}

const fakeFetch = async (url, options = {}) => {
  requests.push({ url, ...options });
  const answer = server.get(url);
  if (answer === undefined) return new Response("não existe", { status: 404 });
  return typeof answer === "function" ? answer(options) : new Response(answer, { headers: { Vary: "Origin" } });
};

/** Runs a worker script as the browser would and gives access to its events. */
function start(code, scope = SCOPE) {
  const handlers = {};
  const self = {
    registration: Object.assign(registration, { scope }),
    skipWaiting: vi.fn(),
    addEventListener: (type, handler) => (handlers[type] = handler),
  };
  new Function("self", "caches", "fetch", code)(self, caches, fakeFetch);
  const run = async (type) => {
    const work = [];
    handlers[type]({ waitUntil: (promise) => work.push(promise) });
    await Promise.all(work);
  };
  return {
    self,
    install: async () => {
      registration.installing = self;
      try {
        await run("install");
        registration.waiting = self;
      } finally {
        registration.installing = null;
      }
    },
    activate: () => {
      if (registration.waiting === self) registration.waiting = null;
      return run("activate");
    },
    /** What the worker answers, or undefined when the request follows its normal way. */
    get: async (url, { mode = "cors", method = "GET" } = {}) => {
      let answer;
      handlers.fetch?.({ request: { url, mode, method }, respondWith: (promise) => (answer = promise) });
      return answer;
    },
  };
}

const release = (name, extra = {}) => ({
  "./": `<html>${name}</html>`,
  [`./assets/${name}.js`]: `js ${name}`,
  "./icon.png": "ícone",
  ...extra,
});
const digests = (files) =>
  Object.fromEntries(Object.entries(files).map(([path, body]) => [path, createHash("sha256").update(body).digest("hex")]));
/** Puts a release on the server, in place of the previous one, and returns its worker. */
function publish(files, code) {
  server = new Map(Object.entries(files).map(([path, body]) => [at(path), body]));
  return start(buildWorker(digests(files), code));
}
const offline = () => (server = { get: () => () => Promise.reject(new TypeError("offline")) });
const page = async (worker, url = SCOPE) => (await worker.get(url, { mode: "navigate" })).text();
const contents = () => [...caches.all.values()].map((cache) => [...cache.values()].map(({ body }) => body).sort());

beforeEach(() => {
  requests = [];
  caches = fakeCaches();
  registration = { installing: null, waiting: null, unregister: vi.fn(async () => true) };
});

async function active(files) {
  const worker = publish(files);
  await worker.install();
  await worker.activate();
  requests = [];
  return worker;
}

describe("offline copy", () => {
  it("opens without network, at every address of the page", async () => {
    const worker = await active(release("A"));
    offline();
    for (const url of ["", "index.html", "?origem=tela", "#topo"]) expect(await page(worker, at(url))).toBe("<html>A</html>");
    expect(await (await worker.get(at("assets/A.js"))).text()).toBe("js A");
    expect(requests).toEqual([]);
  });

  it("downloads without the browser cache and without redirects", async () => {
    await publish(release("A")).install();
    expect(requests).toHaveLength(3);
    for (const request of requests) expect(request).toMatchObject({ cache: "reload", redirect: "error" });
  });

  it("keeps the headers of the host, except the ones that no longer apply", async () => {
    const worker = publish(release("A"));
    const headers = { "Content-Type": "text/html", "Content-Security-Policy": "x", "Content-Encoding": "gzip", Vary: "*" };
    server.set(SCOPE, () => new Response("<html>A</html>", { headers }));
    await worker.install();
    const answer = await worker.get(SCOPE, { mode: "navigate" });
    expect(Object.fromEntries(answer.headers)).toEqual({ "content-type": "text/html", "content-security-policy": "x" });
  });

  it.each([
    ["the forecast", "https://api.open-meteo.com/v1/forecast?latitude=-3.7"],
    ["the city search", "https://geocoding-api.open-meteo.com/v1/search?name=Manaus"],
    ["a file out of the release", at("assets/outro.js")],
    ["a listed file with a query", at("icon.png?v=2")],
    ["the worker itself", at("sw.js")],
    ["another app of the host", "https://host.test/outro/"],
    ["the same path on another host", "https://outro.test/daily-pixel/icon.png"],
  ])("leaves %s alone", async (_, url) => {
    const worker = await active(release("A"));
    for (const mode of ["cors", "no-cors", "navigate"]) {
      if (mode === "navigate" && url.includes("icon.png?")) continue;
      expect(await worker.get(url, { mode })).toBeUndefined();
    }
    expect(requests).toEqual([]);
    expect(contents()).toHaveLength(1);
  });

  it("leaves requests that are not GET alone", async () => {
    const worker = await active(release("A"));
    expect(await worker.get(SCOPE, { method: "POST" })).toBeUndefined();
  });
});

describe("installation", () => {
  const failures = {
    "a missing file": () => new Response("", { status: 404 }),
    "a file of another release": () => new Response("js C"),
    "an interrupted download": () => Promise.reject(new TypeError("offline")),
    "a redirect": ({ redirect }) =>
      redirect === "error" ? Promise.reject(new TypeError("redirect")) : new Response("js B"),
    "a partial answer": () => new Response("js B", { status: 206 }),
  };

  it.each(Object.entries(failures))("fails with %s and keeps the active release", async (_, answer) => {
    const old = await active(release("A"));
    const next = publish(release("B"));
    server.set(at("assets/B.js"), answer);
    await expect(next.install()).rejects.toThrow();
    expect(contents()).toEqual([["<html>A</html>", "js A", "ícone"].sort()]);
    offline();
    expect(await page(old)).toBe("<html>A</html>");
    expect(await (await old.get(at("assets/A.js"))).text()).toBe("js A");
  });

  it("fails when an old page comes with the new files", async () => {
    const next = publish(release("B"));
    server.set(SCOPE, "<html>A</html>");
    await expect(next.install()).rejects.toThrow("Not from this release");
    expect(contents()).toEqual([]);
  });

  it("stores nothing before every file is here, since the browser may stop it at any time", async () => {
    const next = publish(release("B"));
    let stored;
    server.set(at("icon.png"), async () => {
      await new Promise((resolve) => setTimeout(resolve, 50)); // The other files are ready.
      stored = contents().flat();
      return new Response("ícone");
    });
    await next.install();
    expect(stored).toEqual([]);
    expect(contents().flat()).toHaveLength(3);
  });

  it("works on the next attempt", async () => {
    const next = publish(release("B"));
    server.set(at("icon.png"), failures["an interrupted download"]);
    await expect(next.install()).rejects.toThrow();
    server.set(at("icon.png"), "ícone");
    await next.install();
    offline();
    expect(await page(next)).toBe("<html>B</html>");
  });
});

describe("update", () => {
  it("waits, then changes everything at once and removes the previous release", async () => {
    const old = await active(release("A"));
    const next = publish(release("B"));
    await next.install();
    expect(next.self.skipWaiting).not.toHaveBeenCalled();
    // While a window of the previous release is open, it still has all of its files.
    expect(await page(old)).toBe("<html>A</html>");
    expect(await (await old.get(at("assets/A.js"))).text()).toBe("js A");

    await next.activate();
    offline();
    expect(await page(next)).toBe("<html>B</html>");
    expect(contents()).toEqual([["<html>B</html>", "js B", "ícone"].sort()]);
  });

  it("uses another cache when only the worker changes", async () => {
    await active(release("A"));
    const code = readFileSync(new URL("worker.js", import.meta.url), "utf8");
    await publish(release("A"), `${code}\n// outra`).install();
    expect(caches.all.size).toBe(2);
  });

  it("never damages the active release when the same one is published again and fails", async () => {
    const old = await active(release("A"));
    await publish(release("B")).install();
    const again = publish(release("A"));
    offline();
    await again.install(); // Everything is already here.
    caches.all.values().next().value.delete(at("icon.png"));
    await expect(again.install()).rejects.toThrow();
    expect(await page(old)).toBe("<html>A</html>");
  });

  describe("while a newer release arrives", () => {
    /** B waits and C stops in the middle of its download, until finish(). */
    async function twoReleases() {
      await active(release("A"));
      const b = publish(release("B"));
      await b.install();
      const c = publish(release("C"));
      let finish;
      const network = new Promise((resolve) => (finish = resolve));
      server.set(at("icon.png"), () => network.then(() => new Response("ícone")));
      return { b, c, finish };
    }
    async function expectOffline(c) {
      await c.activate();
      offline();
      expect(await page(c)).toBe("<html>C</html>");
      expect(await (await c.get(at("assets/C.js"))).text()).toBe("js C");
      // Nothing of A or B is left behind.
      expect(contents()).toEqual([["<html>C</html>", "js C", "ícone"].sort()]);
    }

    it("keeps the one that is still downloading", async () => {
      const { b, c, finish } = await twoReleases();
      const installing = c.install();
      await vi.waitFor(() => expect(caches.all.size).toBe(3));
      await b.activate();
      finish();
      await installing;
      await expectOffline(c);
    });

    it("keeps the one that finishes during the cleanup", async () => {
      const { b, c, finish } = await twoReleases();
      const installing = c.install();
      await vi.waitFor(() => expect(caches.all.size).toBe(3));
      const { keys } = caches;
      caches.keys = async () => {
        const names = await keys();
        finish();
        await installing;
        return names;
      };
      await b.activate();
      caches.keys = keys;
      await expectOffline(c);
    });

    it("keeps the one that starts during the cleanup", async () => {
      const { b, c, finish } = await twoReleases();
      let installing;
      const { keys } = caches;
      caches.keys = async () => {
        installing = c.install();
        await vi.waitFor(() => expect(caches.all.size).toBe(3));
        return keys();
      };
      await b.activate();
      caches.keys = keys;
      finish();
      await installing;
      await expectOffline(c);
    });
  });

  it("removes only its own caches", async () => {
    for (const name of ["outro-app", "daily-pixel|https://host.test/|1", "daily-pixel|https://host.test/daily-pixel/v2/|1"])
      await caches.open(name);
    await active(release("A"));
    await active(release("B"));
    expect(caches.all.size).toBe(4);
  });
});

describe("a file that the browser discarded", () => {
  const discard = () => caches.all.clear();

  it("comes from the server, verified, and is not stored again", async () => {
    const worker = await active(release("A"));
    discard();
    expect(await page(worker)).toBe("<html>A</html>");
    expect(await (await worker.get(at("assets/A.js"))).text()).toBe("js A");
    expect(caches.all.size).toBe(0);
  });

  it("is an explicit error when the server already has another release", async () => {
    const worker = await active(release("A"));
    discard();
    publish(release("B"));
    const answer = await worker.get(SCOPE, { mode: "navigate" });
    expect(answer.status).toBe(503);
    expect(await answer.text()).toContain("feche o app e abra de novo");
    expect((await worker.get(at("icon.png"))).type).toBe("default"); // The same bytes in both.
    expect((await worker.get(at("assets/A.js"))).type).toBe("error");
  });

  it("is an explicit error without network, also when the storage fails", async () => {
    const worker = await active(release("A"));
    caches.match = () => Promise.reject(new Error("storage"));
    offline();
    expect((await worker.get(SCOPE, { mode: "navigate" })).status).toBe(503);
  });
});

describe("cleanup worker", () => {
  it("replaces the app's worker at once, removes its files and unregisters itself", async () => {
    await caches.open("outro-app");
    await active(release("A"));
    const cleanup = start(CLEANUP);
    await cleanup.install();
    expect(cleanup.self.skipWaiting).toHaveBeenCalledOnce();
    await cleanup.activate();
    expect([...caches.all.keys()]).toEqual(["outro-app"]);
    expect(cleanup.self.registration.unregister).toHaveBeenCalledOnce();
    expect(await cleanup.get(SCOPE, { mode: "navigate" })).toBeUndefined();
  });
});
