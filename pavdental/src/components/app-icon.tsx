import { View, StyleSheet, type StyleProp, type ViewStyle, type TextStyle } from "react-native";
import type { Icon as SpecialistIcon } from "iconsax-react-native";
import Svg, { Path } from "react-native-svg";
import { colors, controlMetrics } from "@/theme";
import { sz } from "@/theme/scale";
import { WISE_ICONS, type WiseIconName } from "./wise-icon-data";
import { WISE_ICON_MAP, SPECIALIST_ICON_MAP, type AppIconName } from "./wise-icon-map";

export type { AppIconName } from "./wise-icon-map";
export type AppIconVariant = "Linear" | "Bold";

/* eslint-disable @typescript-eslint/no-var-requires -- reason: load only the approved specialist glyphs missing from the supplied Wise set */
const SPECIALIST_ICONS = {
  CallSlash: require("iconsax-react-native/dist/cjs/CallSlash.js"),
  ChemicalGlass: require("iconsax-react-native/dist/cjs/ChemicalGlass.js"),
  CloudCross: require("iconsax-react-native/dist/cjs/CloudCross.js"),
  Flag2: require("iconsax-react-native/dist/cjs/Flag2.js"),
  Health: require("iconsax-react-native/dist/cjs/Health.js"),
  Hospital: require("iconsax-react-native/dist/cjs/Hospital.js"),
  Microphone2: require("iconsax-react-native/dist/cjs/Microphone2.js"),
  MicrophoneSlash: require("iconsax-react-native/dist/cjs/MicrophoneSlash.js"),
  Truck: require("iconsax-react-native/dist/cjs/Truck.js"),
  Video: require("iconsax-react-native/dist/cjs/Video.js"),
  VideoSlash: require("iconsax-react-native/dist/cjs/VideoSlash.js"),
  VolumeHigh: require("iconsax-react-native/dist/cjs/VolumeHigh.js"),
  VolumeLow: require("iconsax-react-native/dist/cjs/VolumeLow.js"),
  Wifi: require("iconsax-react-native/dist/cjs/Wifi.js"),
} as const satisfies Record<string, SpecialistIcon>;
/* eslint-enable @typescript-eslint/no-var-requires */

export interface AppIconProps {
  name: AppIconName;
  size?: number;
  color?: string;
  /** Retained for callers; use an official filled Wise variant only when one exists. */
  variant?: AppIconVariant;
  style?: StyleProp<ViewStyle | TextStyle>;
}

/** Shared Wise icon renderer. Original filled SVG paths encode the outline weight. */
export function AppIcon({ name, size: designSize = controlMetrics.icon.size, color = colors.label, variant = "Linear", style }: AppIconProps) {
  // size is in iPhone 17 Pro points; drawn at this screen's scale.
  const size = sz(designSize);
  const specialist = SPECIALIST_ICON_MAP[name as keyof typeof SPECIALIST_ICON_MAP];
  const Specialist = specialist ? SPECIALIST_ICONS[specialist] : undefined;
  let wiseName: WiseIconName = WISE_ICON_MAP[name as keyof typeof WISE_ICON_MAP] ?? "alert";
  if (variant === "Bold" && name === "star") wiseName = "star-fill";
  if (variant === "Bold" && name === "checkCircle") wiseName = "check-circle-fill";
  const glyph = WISE_ICONS[wiseName];
  return <View style={[styles.frame, { width: size, height: size }, style as StyleProp<ViewStyle>]}
    accessible={false} importantForAccessibility="no-hide-descendants">
    {Specialist ? <Specialist size={size} color={color} variant={variant} /> :
      <Svg width={size} height={size} viewBox={glyph.viewBox} fill={color} accessible={false}>
        {glyph.paths.map((path, index) => <Path key={index} {...path} />)}
      </Svg>}
  </View>;
}

const styles = StyleSheet.create({
  frame: { alignItems: "center", justifyContent: "center" },
});
