import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { spacing } from "@/theme";
import { IconButton } from "./icon-button";

interface FlowHeaderProps {
  onBack?: () => void;
  controlStyle?: StyleProp<ViewStyle>;
  iconSize?: number;
  /** Close (X) instead of back, for the first step of a flow opened as a task */
  variant?: "back" | "close";
  /** Optional trailing control (e.g. a search button) */
  right?: React.ReactNode;
  /**
   * Set when the screen already pads for the top inset (SafeAreaView with the
   * top edge). Otherwise the header adds the inset itself.
   */
  insetHandled?: boolean;
}

/**
 * FlowHeader — the top row of a multi-step flow (booking, onboarding): round
 * back button, kept below the status bar. It carries no step bar: each
 * screen's title says where the patient is. Booking screens
 * that drew this themselves sat under the status bar, where the back button
 * couldn't be tapped.
 */
export function FlowHeader({ onBack, variant = "back", right, insetHandled = false, controlStyle, iconSize }: FlowHeaderProps) {
  const insets = useSafeAreaInsets();
  if (!right) {
    return <View collapsable={false} style={[styles.row, { paddingTop: insetHandled ? spacing.xs : insets.top + spacing.xs }]}>
      <IconButton icon={variant === "close" ? "close" : "arrowLeft"}
        label={variant === "close" ? "Close" : "Go back"} variant="soft"
        style={controlStyle} size={iconSize} onPress={onBack ?? (() => router.back())} />
    </View>;
  }
  return (
    <View collapsable={false} style={[styles.row, { paddingTop: insetHandled ? spacing.xs : insets.top + spacing.xs }]}>
      <IconButton
        icon={variant === "close" ? "close" : "arrowLeft"}
        label={variant === "close" ? "Close" : "Go back"}
        variant="soft"
        style={controlStyle}
        size={iconSize}
        onPress={onBack ?? (() => router.back())}
      />
      <View style={styles.fill} />
      {right}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    alignItems: "center",
    flexDirection: "row",
    gap: spacing.md,
    paddingBottom: spacing.sm,
  },
  fill: {
    flex: 1,
  },
});
