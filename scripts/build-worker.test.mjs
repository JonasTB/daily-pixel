// @vitest-environment node
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { buildWorker, listFiles } from "./build-worker.mjs";

const root = (path) => new URL(`../${path}`, import.meta.url);
const versionOf = (worker) => /"version": "(\w+)"/.exec(worker)[1];

describe("release list", () => {
  let dist;
  beforeEach(() => {
    dist = mkdtempSync(join(tmpdir(), "daily-pixel-"));
    mkdirSync(join(dist, "assets"));
    for (const [path, body] of [["index.html", "abc"], ["assets/a b.js", "a"], ["sw.js", "x"], [".DS_Store", "x"]])
      writeFileSync(join(dist, path), body);
  });
  afterEach(() => rmSync(dist, { recursive: true }));

  it("has the page as ./ and every other public file, with its SHA-256", () => {
    const files = listFiles(dist);
    expect(Object.keys(files).sort()).toEqual(["./", "./assets/a%20b.js"]);
    expect(files["./"]).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  });

  it("refuses a folder without a page", () => {
    rmSync(join(dist, "index.html"));
    expect(() => listFiles(dist)).toThrow("index.html");
  });

  it("changes the version with any file or with the worker, and only then", () => {
    const files = listFiles(dist);
    const version = versionOf(buildWorker(files));
    expect(versionOf(buildWorker(listFiles(dist)))).toBe(version);
    expect(versionOf(buildWorker(files, "// outro"))).not.toBe(version);
    writeFileSync(join(dist, "assets/a b.js"), "b");
    expect(versionOf(buildWorker(listFiles(dist)))).not.toBe(version);
  });
});

describe("installation data", () => {
  const manifest = JSON.parse(readFileSync(root("public/manifest.webmanifest"), "utf8"));
  /** Width and height from the PNG header. */
  const size = (name) => {
    const png = readFileSync(root(`public/${name}`));
    return `${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`;
  };

  it("stays inside the folder of the app", () => {
    expect(manifest).toMatchObject({ id: "/daily-pixel/", start_url: "./", scope: "./", display: "standalone" });
    expect(manifest).toMatchObject({ theme_color: "#0d1430", background_color: "#0d1430" });
    expect(manifest.orientation).toBeUndefined();
  });

  it("names icons that exist, in the declared sizes", () => {
    expect(manifest.icons.map(({ sizes, purpose }) => `${sizes} ${purpose}`)).toEqual([
      "192x192 any", "512x512 any", "192x192 maskable", "512x512 maskable",
    ]);
    for (const { src, sizes } of manifest.icons) expect(size(src)).toBe(sizes);
  });

  it("is linked from the page, with the icons for iPhone and browser", () => {
    const html = readFileSync(root("index.html"), "utf8");
    const links = [...html.matchAll(/<link rel="([^"]+)"[^>]*href="\/([^"]+)"/g)].map(([, rel, href]) => [rel, href]);
    expect(links).toEqual([
      ["manifest", "manifest.webmanifest"],
      ["icon", "favicon-32x32.png"],
      ["icon", "favicon.ico"],
      ["apple-touch-icon", "apple-touch-icon.png"],
    ]);
    expect(size("apple-touch-icon.png")).toBe("180x180");
    expect(size("favicon-32x32.png")).toBe("32x32");
    readFileSync(root("public/favicon.ico"));
  });
});
