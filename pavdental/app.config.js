// Adds build-time settings to app.json. The Google Maps keys come from the
// build's environment (EAS: `eas env:create`), never from the repo:
//
//   GOOGLE_MAPS_ANDROID_API_KEY  key restricted to Android apps (com.zisam.pavdental)
//   GOOGLE_MAPS_IOS_API_KEY      key restricted to iOS apps (com.pavdental.app)
//   GOOGLE_MAP_API               used for either platform when its own key isn't set
//
// Without a key, iPhone builds show Apple Maps and Android builds show the
// status panel instead of a map. The app only learns whether a key was set,
// never the key itself (extra.googleMaps).
//
// Over-the-air updates (ADR-0005): the update address needs the EAS project id,
// which does not exist until `npx eas init` is run. Until then updates are
// switched off, so no build can point at an invented address. Once the id is in
// app.json (extra.eas.projectId), updates turn on by themselves: the app checks
// when it opens, never delays the first screen waiting for one (a fix is used
// from the next launch), and takes updates only for its own runtime version.
//
// Android push (FCM) needs Firebase's google-services.json. On EAS, add it as a
// file variable called GOOGLE_SERVICES_JSON; locally, put the file next to this
// one. Without it an Android build runs, but no phone can register for push.
//
// A production build on EAS stops here if a setting real patients depend on is
// missing, instead of producing a store build without payments, maps or push.
const fs = require("fs");
const path = require("path");

function googleServicesFile() {
  const fromEnv = process.env.GOOGLE_SERVICES_JSON?.trim();
  if (fromEnv) return fromEnv;
  return fs.existsSync(path.join(__dirname, "google-services.json")) ? "./google-services.json" : undefined;
}

function missingProductionSettings({ androidKey, servicesFile }) {
  const missing = [];
  if (!process.env.EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY?.trim().startsWith("pk_live_")) {
    missing.push("EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY (a live key, pk_live_...)");
  }
  if (process.env.EAS_BUILD_PLATFORM === "android") {
    if (!androidKey) missing.push("GOOGLE_MAPS_ANDROID_API_KEY");
    if (!servicesFile) missing.push("GOOGLE_SERVICES_JSON (Firebase file for push)");
  }
  return missing;
}

module.exports = ({ config }) => {
  const projectId = config.extra?.eas?.projectId;
  const updates = projectId
    ? {
        url: `https://u.expo.dev/${projectId}`,
        enabled: true,
        checkAutomatically: "ON_LOAD",
        fallbackToCacheTimeout: 0,
      }
    : { enabled: false };

  const shared = process.env.GOOGLE_MAP_API?.trim() || "";
  const androidKey = process.env.GOOGLE_MAPS_ANDROID_API_KEY?.trim() || shared;
  const iosKey = process.env.GOOGLE_MAPS_IOS_API_KEY?.trim() || shared;

  const servicesFile = googleServicesFile();
  // EAS sets this only on its build machines, so local commands are unaffected.
  if (process.env.EAS_BUILD_PROFILE === "production") {
    const missing = missingProductionSettings({ androidKey, servicesFile });
    if (missing.length > 0) {
      throw new Error(`Production build stopped. Add these EAS environment variables first:\n- ${missing.join("\n- ")}`);
    }
  }

  const mapsPlugin = [
    "react-native-maps",
    {
      ...(androidKey ? { androidGoogleMapsApiKey: androidKey } : {}),
      ...(iosKey ? { iosGoogleMapsApiKey: iosKey } : {}),
    },
  ];

  return {
    ...config,
    updates: { ...config.updates, ...updates },
    android: {
      ...config.android,
      ...(servicesFile ? { googleServicesFile: servicesFile } : {}),
    },
    plugins: [...(config.plugins ?? []), mapsPlugin],
    extra: {
      ...config.extra,
      googleMaps: { android: Boolean(androidKey), ios: Boolean(iosKey) },
    },
  };
};
