import { Platform } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { spacing } from "@/theme";
import { sz } from "@/theme/scale";

/**
 * Space under a footer, button or sheet that sits on the bottom edge.
 *
 * On iPhone the bottom inset is the home-indicator strip: mostly empty, so it
 * doubles as the footer's padding (the larger of the two is enough). On
 * Android the inset is the system navigation bar itself (three buttons or the
 * gesture pill), which the app draws behind edge to edge, so the gap goes on
 * top of it, or the content touches the bar. With no inset (older phones,
 * web) it is just the gap. The gap is a design size, scaled to the screen.
 */
export function bottomSpace(inset: number, gap: number, os: string = Platform.OS): number {
  const space = sz(gap);
  return os === "android" ? inset + space : Math.max(space, inset);
}

/** bottomSpace for this screen. */
export function useBottomSpace(gap: number = spacing.md): number {
  const { bottom } = useSafeAreaInsets();
  return bottomSpace(bottom, gap);
}
