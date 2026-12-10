import { Dimensions, PixelRatio, Platform } from "react-native";

/**
 * Screen-relative sizing. The app is designed on an iPhone 17 Pro (402 x 874
 * points); every size in it (spacing, type, radii, icons, art) is scaled by how
 * this screen compares, so a screen looks the same on any phone, just larger or
 * smaller. Text still also follows the phone's own text-size setting.
 *
 * The factor is the smaller of the width and height ratios, so a short or a
 * narrow phone both fit. It is clamped so tablets don't get giant controls and
 * small phones keep readable text. Web and tests stay at 1.
 */
export const DESIGN_WIDTH = 402;
export const DESIGN_HEIGHT = 874;
const MIN_FACTOR = 0.8;
const MAX_FACTOR = 1.3;

export function scaleFactorFor(width: number, height: number): number {
  const short = Math.min(width, height);
  const long = Math.max(width, height);
  if (!short || !long) return 1;
  const factor = Math.min(short / DESIGN_WIDTH, long / DESIGN_HEIGHT);
  return Math.min(MAX_FACTOR, Math.max(MIN_FACTOR, factor));
}

function deviceFactor(): number {
  if (Platform.OS === "web" || process.env.NODE_ENV === "test") return 1;
  const { width, height } = Dimensions.get("window");
  return scaleFactorFor(width, height);
}

/** This device's factor against the iPhone 17 Pro (1 there, on web and in tests). */
export const SCALE = deviceFactor();

/** A design size (in iPhone 17 Pro points) for this screen, on a whole pixel. */
export function sz(value: number, factor: number = SCALE): number {
  if (factor === 1 || value === 0) return value;
  return PixelRatio.roundToNearestPixel(value * factor);
}

// Style keys that are sizes. Hairlines (borderWidth), ratios (flex, opacity,
// aspectRatio), stacking (zIndex, elevation) and transforms keep their values.
const SIZE_KEYS = new Set([
  "width", "height", "minWidth", "minHeight", "maxWidth", "maxHeight",
  "margin", "marginTop", "marginBottom", "marginLeft", "marginRight", "marginHorizontal", "marginVertical", "marginStart", "marginEnd",
  "padding", "paddingTop", "paddingBottom", "paddingLeft", "paddingRight", "paddingHorizontal", "paddingVertical", "paddingStart", "paddingEnd",
  "top", "bottom", "left", "right", "start", "end",
  "gap", "rowGap", "columnGap",
  "fontSize", "lineHeight", "letterSpacing",
  "borderRadius", "borderTopLeftRadius", "borderTopRightRadius", "borderBottomLeftRadius", "borderBottomRightRadius",
  "borderTopStartRadius", "borderTopEndRadius", "borderBottomStartRadius", "borderBottomEndRadius",
  "shadowRadius", "textShadowRadius",
]);

/** One style object with its sizes scaled (strings like "50%" are left alone). */
export function scaleStyle<T extends object>(style: T, factor: number = SCALE): T {
  if (factor === 1 || !style || typeof style !== "object") return style;
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(style)) {
    if (typeof value === "number" && SIZE_KEYS.has(key)) out[key] = sz(value, factor);
    else if ((key === "shadowOffset" || key === "textShadowOffset") && value && typeof value === "object") {
      const offset = value as { width?: number; height?: number };
      out[key] = { width: sz(offset.width ?? 0, factor), height: sz(offset.height ?? 0, factor) };
    } else out[key] = value;
  }
  return out as T;
}

/** A map of named styles (as StyleSheet.create takes) with every size scaled. */
export function scaleStyles<T extends Record<string, object>>(styles: T, factor: number = SCALE): T {
  if (factor === 1) return styles;
  const out: Record<string, object> = {};
  for (const [name, style] of Object.entries(styles)) out[name] = scaleStyle(style, factor);
  return out as T;
}
