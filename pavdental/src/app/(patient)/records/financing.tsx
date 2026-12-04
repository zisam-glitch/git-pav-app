import { Linking, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AppIcon, FlowHeader, Illustration, ThemedText } from "@/components";
import { colors, sizes, spacing } from "@/theme";
import { useFinancing } from "@/features/hooks/use-dental-api";

// Payment plans are arranged through the practice's finance provider. The app
// only points patients there; it never shows limits, rates or approvals
// (decisions log #5). Layout: Wise "Direct Debits" intro (Mobbin 0c6f4dee):
// large left title, 3D art centred, centred lede, one full-width green pill
// for the single action, then the small print.
const FALLBACK_FINANCE_URL = "https://www.pavdental.com/services/finance";

export default function PaymentPlansScreen() {
  const insets = useSafeAreaInsets();
  const { data } = useFinancing();
  const financeUrl = data?.financeInfoUrl || FALLBACK_FINANCE_URL;

  return <View style={[styles.screen, { paddingTop: insets.top }]}>
    <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}>
      <FlowHeader insetHandled />
      <ThemedText accessibilityRole="header" style={styles.title}>Payment plans</ThemedText>
      <View style={styles.hero}>
        <Illustration name="payments" size={200} />
        <ThemedText style={styles.summary}>
          You may be able to spread the cost of your treatment. Options, eligibility and
          terms are set by our finance partner and explained on our website.
        </ThemedText>
      </View>

      <Pressable accessibilityRole="link" accessibilityLabel="Open finance page"
        accessibilityHint="Opens our website in your browser"
        onPress={() => Linking.openURL(financeUrl).catch(() => {})}
        style={({ pressed }) => [styles.pill, pressed && styles.pressed]}>
        <ThemedText style={styles.pillLabel}>Open finance page</ThemedText>
        <AppIcon name="externalLink" size={18} color={colors.onAccent} />
      </Pressable>
      <ThemedText style={[styles.muted, styles.note]}>
        Applying is done with the finance provider, not in this app. If you have questions,
        ask the practice team at your next visit or send us a message.
      </ThemedText>
    </ScrollView>
  </View>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: spacing.gutter },
  title: { fontSize: 32, lineHeight: 38, letterSpacing: -0.8, fontWeight: "600", marginTop: 16 },
  hero: { alignItems: "center", gap: 24, marginTop: 40 },
  summary: { fontSize: 16, lineHeight: 24, color: colors.secondaryLabel, textAlign: "center", maxWidth: 340 },
  // Same 52pt capsule as Button primary; drawn here because it opens a link, not an in-app action
  pill: { minHeight: sizes.button, borderRadius: sizes.button / 2, backgroundColor: colors.accent, flexDirection: "row", gap: 8, alignItems: "center", justifyContent: "center", paddingHorizontal: 24, marginTop: 24 },
  pillLabel: { fontSize: 16, lineHeight: 22, fontWeight: "600", color: colors.onAccent },
  muted: { fontSize: 14, lineHeight: 20, color: colors.secondaryLabel },
  note: { marginTop: 16, textAlign: "center" },
  pressed: { opacity: 0.7 },
});
