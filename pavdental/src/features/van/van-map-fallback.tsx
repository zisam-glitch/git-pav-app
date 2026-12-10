import { StyleSheet, View } from "react-native";
import { AppIcon } from "@/components";
import { colors, radius } from "@/theme";

/**
 * Stands in for the map where one can't be drawn (a browser or Android build
 * with no maps key): a quiet panel, with the address pin once there is one.
 */
export function VanMapFallback({ pin = true }: { pin?: boolean }) {
  return (
    <View style={styles.panel} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {pin ? <View style={styles.bubble}>
        <AppIcon name="mapPin" size={18} color={colors.ink} />
      </View> : <AppIcon name="truck" size={28} color={colors.tertiaryLabel} />}
    </View>
  );
}

const styles = StyleSheet.create({
  bubble: {
    alignItems: "center",
    backgroundColor: colors.systemBackground,
    borderColor: colors.ink,
    borderRadius: radius.full,
    borderWidth: 2,
    height: 40,
    justifyContent: "center",
    width: 40,
  },
  panel: {
    ...StyleSheet.absoluteFill,
    alignItems: "center",
    backgroundColor: colors.inkSubtle,
    justifyContent: "center",
  },
});
