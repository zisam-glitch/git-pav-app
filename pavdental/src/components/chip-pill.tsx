import { Pressable, StyleSheet, View, StyleProp, ViewStyle } from "react-native";
import { safeHaptics } from "@/lib/haptics";
import { colors, spacing, radius } from "@/theme";
import { ThemedText } from "./themed-text";

type ChipTone = "neutral" | "fill" | "ink" | "success" | "info" | "warning";

interface ChipPillProps {
  label: string;
  /** ink = selected/emphasis; neutral = resting; status tones for meta chips */
  tone?: ChipTone;
  selected?: boolean;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
}

const toneMap: Record<ChipTone, { bg: string; text: string; border: string }> = {
  // Wise selectable option: outlined white pill with a 1px separator border
  neutral: { bg: colors.background, text: colors.label, border: colors.separator },
  // Same outlined white pill, for use on neutral cards
  fill: { bg: colors.background, text: colors.label, border: colors.separator },
  // Selected: Wise ink fill with white text
  ink: { bg: colors.ink, text: colors.onInk, border: colors.ink },
  success: { bg: colors.successSubtle, text: colors.success, border: "transparent" },
  info: { bg: colors.infoSubtle, text: colors.info, border: "transparent" },
  warning: { bg: colors.warningSubtle, text: colors.warning, border: "transparent" },
};

/**
 * ChipPill — capsule chip for filters, meta labels, and choice rows
 * (Wise pattern: outlined 1px pill on white, ink fill when selected).
 * Pass onPress for interactive chips; without it the chip is static meta.
 */
export function ChipPill({ label, tone = "neutral", selected, onPress, style }: ChipPillProps) {
  const t = selected ? toneMap.ink : toneMap[tone];
  const interactive = !!onPress;

  const content = (
    <View style={[styles.base, { backgroundColor: t.bg, borderColor: t.border }, style]}>
      <ThemedText variant="footnote" style={[styles.label, { color: t.text }]} numberOfLines={1}>
        {label}
      </ThemedText>
    </View>
  );

  if (!interactive) return content;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: !!selected }}
      hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
      onPress={() => {
        safeHaptics.impactAsync("light").catch(() => {});
        onPress();
      }}
      style={({ pressed }) => [{ opacity: pressed ? 0.7 : 1, transform: [{ scale: pressed ? 0.96 : 1 }] }]}
    >
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    alignSelf: "flex-start",
    borderRadius: radius.full,
    borderWidth: 1,
    justifyContent: "center",
    minHeight: 36,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
  },
  label: {
    fontWeight: "600",
  },
});
