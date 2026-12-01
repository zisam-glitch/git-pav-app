import { Linking, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AppIcon, FlowHeader, ThemedText } from "@/components";
import { colors, spacing } from "@/theme";
import { useFinancing } from "@/features/hooks/use-dental-api";

// Payment plans are arranged through the practice's finance provider. The app
// only points patients there; it never shows limits, rates or approvals
// (decisions log #5). Layout: accepted Pav/Wise detail header and a single
// Wise row (Mobbin dad183c2) for the one action.
const FALLBACK_FINANCE_URL = "https://www.pavdental.com/services/finance";

export default function PaymentPlansScreen() {
  const insets = useSafeAreaInsets();
  const { data } = useFinancing();
  const financeUrl = data?.financeInfoUrl || FALLBACK_FINANCE_URL;

  return <View style={[styles.screen, { paddingTop: insets.top }]}>
    <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}>
      <FlowHeader insetHandled />
      <ThemedText accessibilityRole="header" style={styles.title}>Payment plans</ThemedText>
      <ThemedText style={styles.summary}>
        You may be able to spread the cost of your treatment. Options, eligibility and
        terms are set by our finance partner and explained on our website.
      </ThemedText>

      <ThemedText accessibilityRole="header" style={styles.sectionTitle}>See payment plan options</ThemedText>
      <Pressable accessibilityRole="link" accessibilityLabel="Open finance page"
        onPress={() => Linking.openURL(financeUrl).catch(() => {})}
        style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
        <View style={styles.rowIcon}><AppIcon name="creditCard" size={24} color={colors.ink} /></View>
        <View style={styles.flex}>
          <ThemedText style={styles.rowTitle}>Open finance page</ThemedText>
          <ThemedText style={styles.muted}>Opens our website in your browser</ThemedText>
        </View>
        <AppIcon name="externalLink" size={20} color={colors.ink} />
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
  summary: { fontSize: 16, lineHeight: 24, color: colors.secondaryLabel, marginTop: 8 },
  sectionTitle: { fontSize: 22, lineHeight: 28, letterSpacing: -0.3, fontWeight: "600", marginTop: 32, marginBottom: 4 },
  row: { flexDirection: "row", alignItems: "center", gap: 16, minHeight: 72, paddingVertical: 12 },
  rowIcon: { width: 48, height: 48, borderRadius: 24, borderWidth: 1, borderColor: "#D6D6D3", alignItems: "center", justifyContent: "center" },
  flex: { flex: 1, gap: 2 },
  rowTitle: { fontSize: 16, lineHeight: 22, fontWeight: "600", color: colors.label },
  muted: { fontSize: 14, lineHeight: 20, color: colors.secondaryLabel },
  note: { marginTop: 8 },
  pressed: { opacity: 0.7 },
});
