import { Pressable, StyleSheet } from "react-native";
import { safeHaptics } from "@/lib/haptics";
import { colors, radius, spacing } from "@/theme";
import { ThemedText } from "../themed-text";

interface RowPillProps {
  title: string;
  accessibilityLabel: string;
  onPress: () => void;
  /** Red label for a destructive action such as Remove */
  destructive?: boolean;
  /** With destructive: a solid red pill with white text, like Wise's "Delete". */
  solid?: boolean;
  disabled?: boolean;
}

/**
 * RowPill — the small grey pill Wise puts at the end of a detail row
 * ("Edit", "Show"): 32pt tall, 14pt semibold, with a 44pt touch target.
 */
export function RowPill({ title, accessibilityLabel, onPress, destructive = false, solid = false, disabled = false }: RowPillProps) {
  const solidDanger = destructive && solid;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      disabled={disabled}
      hitSlop={{ top: 6, bottom: 6, left: 2, right: 2 }}
      onPress={() => {
        safeHaptics.impactAsync("light").catch(() => {});
        onPress();
      }}
      style={({ pressed }) => [styles.pill, solidDanger && styles.solidPill, pressed && styles.pressed, disabled && styles.disabled]}
    >
      <ThemedText style={[styles.label, destructive && styles.destructive, solidDanger && styles.solidLabel]}>{title}</ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pill: {
    alignItems: "center",
    backgroundColor: colors.inkSubtle,
    borderRadius: radius.full,
    justifyContent: "center",
    minHeight: 32,
    paddingHorizontal: spacing.sm,
  },
  pressed: { opacity: 0.7 },
  disabled: { opacity: 0.5 },
  label: { color: colors.label, fontSize: 14, fontWeight: "600", lineHeight: 20 },
  destructive: { color: colors.danger },
  solidPill: { backgroundColor: colors.danger },
  solidLabel: { color: colors.background },
});
