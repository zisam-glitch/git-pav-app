/**
 * Bundled image sizes.
 *
 * Every picture a screen require()s ships inside the app and is decoded on
 * the phone, so a 1 MB PNG drawn in a 180pt card costs download size, memory
 * and a slower first screen. The bundle-size check only measures JavaScript,
 * so this one keeps the pictures honest: each bundled raster stays under
 * 600 KB, and the large card art is WebP.
 */

import { readFileSync, readdirSync, statSync, existsSync } from "fs";
import { join, dirname, resolve } from "path";

function assert(condition: boolean, message: string) {
  if (!condition) {
    console.error(`❌ FAILED: ${message}`);
    process.exit(1);
  } else {
    console.log(`✓ PASSED: ${message}`);
  }
}

console.log("\n🖼  RUNNING BUNDLED IMAGE SIZE TESTS...\n");

const srcRoot = join(__dirname, "..");
const MAX_BYTES = 600 * 1024;

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (name === "__tests__" || name === "__component__" || name === "node_modules") return [];
    return statSync(path).isDirectory() ? walk(path) : /\.(tsx?|jsx?)$/.test(name) ? [path] : [];
  });
}

const images = new Map<string, string>();
for (const file of walk(srcRoot)) {
  const src = readFileSync(file, "utf8");
  for (const m of src.matchAll(/require\("([^"]+\.(?:png|jpe?g|webp|gif))"\)/g)) {
    images.set(resolve(dirname(file), m[1]), file);
  }
}
assert(images.size >= 10, `found the bundled images (${images.size})`);

for (const [image, from] of images) {
  assert(existsSync(image), `${image.replace(srcRoot, "src")} exists (required by ${from.replace(srcRoot, "src")})`);
  const kb = Math.round(statSync(image).size / 1024);
  assert(statSync(image).size <= MAX_BYTES, `${image.split("/assets/")[1] ?? image} is ${kb} KB (limit 600 KB)`);
}

const cardArt = [...images.keys()].filter((p) => /\/assets\/(home|registration)-/.test(p));
assert(cardArt.length >= 10 && cardArt.every((p) => p.endsWith(".webp")), "home and sign-up card art is WebP");

console.log("\n🎉 ALL BUNDLED IMAGE SIZE TESTS PASSED (0 FAILURES)!\n");
