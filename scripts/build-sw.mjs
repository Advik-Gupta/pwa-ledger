import { build } from "esbuild";
import { injectManifest } from "@serwist/build";
import { join } from "node:path";
import { rmSync } from "node:fs";

const root = join(import.meta.dirname, "..");
const temp = join(root, ".next", "sw-bundle.js");

await build({
  entryPoints: [join(root, "sw.ts")],
  bundle: true,
  format: "iife",
  minify: true,
  target: "es2020",
  outfile: temp,
});

const { count, size, warnings } = await injectManifest({
  swSrc: temp,
  swDest: join(root, "out", "sw.js"),
  globDirectory: join(root, "out"),
  globPatterns: ["**/*.{html,js,css,png,svg,ico,webmanifest,txt,woff2,gz,json}"],
  globIgnores: ["sw.js", "splash/**", "404.html", "_not-found*"],
  maximumFileSizeToCacheInBytes: 20 * 1024 * 1024,
  dontCacheBustURLsMatching: /^_next\/static\//,
});

rmSync(temp);
for (const w of warnings) console.warn(w);
console.log(`service worker precaches ${count} files, ${(size / 1024 / 1024).toFixed(1)} MB`);
