/**
 * Google Play release rules that a config change could quietly break.
 * The manifest itself is generated at build time, so this checks its inputs.
 */
import fs from "fs";
import path from "path";

function assert(condition: boolean, message: string) {
  if (!condition) {
    console.error(`❌ FAILED: ${message}`);
    process.exit(1);
  }
  console.log(`✓ PASSED: ${message}`);
}

const root = path.resolve(__dirname, "../..");
const read = (file: string) => fs.readFileSync(path.join(root, file), "utf-8");
const app = JSON.parse(read("app.json")).expo;
const eas = JSON.parse(read("eas.json"));

assert(app.android.package === "com.zisam.pavdental", "updates the app that is already on Google Play");
assert(app.android.versionCode > 4, "version code is above the one live on Google Play (4)");
const blocked: string[] = app.android.blockedPermissions ?? [];
assert(blocked.includes("android.permission.SYSTEM_ALERT_WINDOW"), "release builds can't draw over other apps");
assert(
  blocked.includes("android.permission.READ_MEDIA_IMAGES"),
  "no broad photo access (added by expo-screen-capture; the system photo picker doesn't need it)"
);
assert(app.android.allowBackup === false, "app data is kept out of Android cloud backups");
assert(eas.submit.production.android.track === "internal", "store uploads go to internal testing first");

const background = read("src/features/van/background-location.ts");
const gate = background.indexOf('if (!options.disclosureAccepted) return "needs-disclosure"');
const request = background.indexOf("Location.requestBackgroundPermissionsAsync()");
assert(gate > 0 && gate < request, "background location is explained before Android asks");
assert(
  /even when the app is closed or not in use/.test(read("src/app/(operator)/shift.tsx")),
  "the explanation says location is used while the app is closed"
);

// eslint-disable-next-line @typescript-eslint/no-var-requires
const makeConfig = require("../../app.config.js") as (input: { config: unknown }) => { android: { googleServicesFile?: string } };
const KEYS = [
  "EAS_BUILD_PROFILE",
  "EAS_BUILD_PLATFORM",
  "EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY",
  "GOOGLE_MAPS_ANDROID_API_KEY",
  "GOOGLE_MAP_API",
  "GOOGLE_SERVICES_JSON",
];
const saved = KEYS.map((key) => [key, process.env[key]] as const);
function withEnv(env: Record<string, string>) {
  for (const key of KEYS) delete process.env[key];
  Object.assign(process.env, env);
  try {
    return { config: makeConfig({ config: app }), error: "" };
  } catch (err) {
    return { config: null, error: (err as Error).message };
  }
}

const hasLocalFile = fs.existsSync(path.join(root, "google-services.json"));
const bare = withEnv({ EAS_BUILD_PROFILE: "production", EAS_BUILD_PLATFORM: "android" });
assert(
  bare.error.includes("EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY") &&
    bare.error.includes("GOOGLE_MAPS_ANDROID_API_KEY") &&
    (hasLocalFile || bare.error.includes("GOOGLE_SERVICES_JSON")),
  "a production build without payments, maps or push settings stops"
);
const complete = {
  EAS_BUILD_PROFILE: "production",
  EAS_BUILD_PLATFORM: "android",
  EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY: "pk_live_example",
  GOOGLE_MAPS_ANDROID_API_KEY: "example",
  GOOGLE_SERVICES_JSON: "/tmp/google-services.json",
};
const full = withEnv(complete);
assert(
  full.error === "" && full.config?.android.googleServicesFile === "/tmp/google-services.json",
  "a complete production build goes ahead and uses the Firebase file"
);
assert(
  withEnv({ ...complete, EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY: "pk_test_example" }).error !== "",
  "a production build with a test Stripe key stops"
);
assert(withEnv({ EAS_BUILD_PROFILE: "preview" }).error === "", "preview builds don't need production settings");
assert(withEnv({}).error === "", "local commands don't need production settings");

for (const [key, value] of saved) {
  if (value === undefined) delete process.env[key];
  else process.env[key] = value;
}
console.log("\nPlay Store config checks passed.");
