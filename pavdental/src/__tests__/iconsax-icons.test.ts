/**
 * Shared icon contract: supplied Wise paths, explicit approved specialist exceptions,
 * decorative accessibility, bounded bundle imports and no text glyph substitutes.
 */

import { existsSync, readFileSync, readdirSync, statSync } from "fs";
import { join } from "path";
import { createHash } from "crypto";
import { WISE_ICON_MAP, SPECIALIST_ICON_MAP } from "../components/wise-icon-map";
import { WISE_ICONS } from "../components/wise-icon-data";

function assert(condition: boolean, message: string) {
  if (!condition) {
    console.error(`❌ FAILED: ${message}`);
    process.exit(1);
  } else {
    console.log(`✓ PASSED: ${message}`);
  }
}

console.log("\n🔣 RUNNING WISE ICON TESTS...\n");

const SRC = join(__dirname, "..");
const files: string[] = [];
const walk = (dir: string) => {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (name === "__tests__" || name === "node_modules") continue;
    if (statSync(p).isDirectory()) walk(p);
    else if (/\.tsx?$/.test(name)) files.push(p);
  }
};
walk(SRC);

const iconModule = readFileSync(join(SRC, "components/app-icon.tsx"), "utf8");
const required = [...iconModule.matchAll(/require\("iconsax-react-native\/dist\/cjs\/([A-Za-z0-9]+)\.js"\)/g)].map((m) => m[1]);
const vendor = join(SRC, "..", "assets/icons/wise");
const provenance = JSON.parse(readFileSync(join(vendor, "provenance.json"), "utf8"));
const names = new Set(Object.keys(WISE_ICONS));
assert(!Object.values(WISE_ICON_MAP).some((name: string) => ["fast-flag", "card-wise", "card-transferwise"].includes(name)), "Pav interface glyphs do not substitute Wise branding for neutral actions");
assert(Object.values(WISE_ICON_MAP).every((name) => names.has(name)), "every semantic Wise mapping resolves to a vendored glyph");
assert(provenance.icons.length === names.size, "every bundled Wise glyph has source provenance");
for (const item of provenance.icons) {
  const svg = readFileSync(join(vendor, item.file), "utf8");
  assert(createHash("sha256").update(svg).digest("hex") === item.sha256, `${item.name}: original source hash matches`);
  const glyph = WISE_ICONS[item.name as keyof typeof WISE_ICONS];
  const sourcePaths = [...svg.matchAll(/\bd="([^"]+)"/g)].map((m) => m[1]);
  assert(JSON.stringify(glyph.paths.map((path) => path.d)) === JSON.stringify(sourcePaths), `${item.name}: native paths match source`);
  assert(svg.includes(`viewBox="${glyph.viewBox}"`), `${item.name}: viewBox preserved`);
}
assert(JSON.stringify(SPECIALIST_ICON_MAP) === JSON.stringify(provenance.specialistExceptions), "specialist exceptions match the approved migration manifest");
assert(new Set(required).size === new Set(Object.values(SPECIALIST_ICON_MAP)).size, "only specialist glyphs are loaded from the prior package");
assert(/accessible=\{false\}/.test(iconModule) && /no-hide-descendants/.test(iconModule), "glyphs remain decorative; controls own their accessible labels");
const missing = required.filter((n) => !existsSync(join(SRC, "..", "node_modules/iconsax-react-native/dist/cjs", `${n}.js`)));
assert(missing.length === 0, `every Iconsax glyph exists in the package${missing.length ? `: ${missing.join(", ")}` : ""}`);
assert(!/from "iconsax-react-native";/.test(iconModule.replace(/import type[^;]*;/g, "")), "AppIcon doesn't import the whole icon set into the bundle");
assert(/variant = "Linear"/.test(iconModule), "Linear is the default style");

const otherLibs = files.filter((f) => /from "(@expo\/vector-icons|react-native-vector-icons|lucide-react-native|expo-symbols)/.test(readFileSync(f, "utf8")));
assert(otherLibs.length === 0, `no other icon library is imported${otherLibs.length ? `: ${otherLibs.join(", ")}` : ""}`);

const bold = files.filter((f) => /variant=\{?"Bold"/.test(readFileSync(f, "utf8"))).map((f) => f.slice(SRC.length + 1)).sort();
assert(bold.every((f) => ["app/(patient)/(tabs)/_layout.tsx", "components/checkbox-mark.tsx"].includes(f)), `Bold appears only on the active tab and a ticked checkbox (${bold.join(", ")})`);

const glyphs = files.filter((f) => !f.endsWith("app-icon.tsx") && /[✓✕☑☐✔✗✘○▲▼►◄▶◀›‹]/.test(readFileSync(f, "utf8")));
assert(glyphs.length === 0, `no text glyphs used as icons${glyphs.length ? `: ${glyphs.join(", ")}` : ""}`);
const typedPlus = files.filter((f) => /title="\+ /.test(readFileSync(f, "utf8")));
assert(typedPlus.length === 0, "buttons use the shared Wise plus, not a typed '+'");

console.log("\n🎉 ALL WISE ICON TESTS PASSED (0 FAILURES)!\n");
