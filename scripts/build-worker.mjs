// Writes dist/sw.js from the files that Vite left in dist/. With --retire, writes the cleanup worker instead.
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

const source = (name) => readFileSync(new URL(`../src/pwa/${name}`, import.meta.url), "utf8");
const sha256 = (data) => createHash("sha256").update(data).digest("hex");

/** SHA-256 of each published file by relative address. The page is listed as "./", since hosts may redirect index.html. */
export function listFiles(dist) {
  const paths = readdirSync(dist, { recursive: true, withFileTypes: true })
    // Hidden files, such as .DS_Store, are not served by every host.
    .filter((entry) => entry.isFile() && !entry.name.startsWith("."))
    .map((entry) => relative(dist, join(entry.parentPath, entry.name)).split(sep).join("/"))
    .filter((path) => path !== "sw.js")
    .sort();
  if (!paths.includes("index.html")) throw new Error(`No index.html in ${dist}`);
  return Object.fromEntries(
    paths.map((path) => [path === "index.html" ? "./" : `./${encodeURI(path)}`, sha256(readFileSync(join(dist, path)))]),
  );
}

/** The version also covers the worker's own code, so a change in it never reuses the active cache. */
export function buildWorker(files, code = source("worker.js")) {
  const version = sha256(JSON.stringify(files) + code).slice(0, 16);
  return `const RELEASE = ${JSON.stringify({ version, files }, null, 2)};\n${code}`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dist = fileURLToPath(new URL("../dist/", import.meta.url));
  const files = listFiles(dist);
  const retire = process.argv.includes("--retire");
  writeFileSync(join(dist, "sw.js"), retire ? source("cleanup.js") : buildWorker(files));
  console.log(retire ? "dist/sw.js: limpeza da PWA" : `dist/sw.js: ${Object.keys(files).length} arquivos`);
}
