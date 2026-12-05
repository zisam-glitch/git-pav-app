import { StyleSheet } from "react-native";
import { SCALE, scaleStyles } from "./scale";

// Loaded first (index.ts), before any screen builds its styles: every
// StyleSheet.create in the app then gets sizes scaled to this screen (see
// scale.ts). On an iPhone 17 Pro, on web and in tests the factor is 1 and
// nothing changes.
if (SCALE !== 1) {
  const create = StyleSheet.create;
  StyleSheet.create = ((styles: Record<string, object>) => create(scaleStyles(styles))) as typeof StyleSheet.create;
}
