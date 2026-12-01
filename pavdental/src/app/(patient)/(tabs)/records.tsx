import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { AppIcon, Button, ThemedText, type AppIconName } from "@/components";
import { usePullToRefresh } from "@/lib/pull-to-refresh";
import { colors, spacing } from "@/theme";
import { useCurrentUser } from "@/features/auth/auth-store";
import { useOdontogram, useOralHealthInsights } from "@/features/hooks/use-dental-api";
import { chartState, recallSummary, toothChartSummary } from "@/features/records/records-summary";

// Records hub. Layout follows Wise's Payments tab (Mobbin dad183c2): a large
// title, then titled sections of outlined-circle rows. Every destination is
// visible at once; the earlier segmented filter hid half of them.

interface RecordRow {
  icon: AppIconName;
  title: string;
  subtitle: string;
  route: string;
}

function RecordLink({ icon, title, subtitle, route }: RecordRow) {
  const router = useRouter();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${subtitle}`}
      onPress={() => router.push(route as never)}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <View style={styles.rowIcon}>
        <AppIcon name={icon} size={24} color={colors.ink} />
      </View>
      <View style={styles.rowText}>
        <ThemedText style={styles.rowTitle}>{title}</ThemedText>
        <ThemedText style={styles.rowSubtitle}>{subtitle}</ThemedText>
      </View>
      <AppIcon name="chevronRight" size={16} color={colors.ink} />
    </Pressable>
  );
}

function Section({ title, rows }: { title: string; rows: RecordRow[] }) {
  return (
    <View style={styles.section}>
      <ThemedText accessibilityRole="header" style={styles.sectionTitle}>{title}</ThemedText>
      {rows.map((row) => <RecordLink key={row.route} {...row} />)}
    </View>
  );
}

export default function PatientRecordsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const refresh = usePullToRefresh();
  const userId = useCurrentUser()?.id || "";
  const chart = useOdontogram(userId);
  const insights = useOralHealthInsights();
  const state = chartState(chart);
  const refreshFailed = (chart.isError && state !== "error") || (insights.isError && insights.data !== undefined);
  const retry = () => { chart.refetch(); insights.refetch(); };

  return (
    <ScrollView
      testID="patient-records"
      style={styles.screen}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + 8 }]}
      refreshControl={<RefreshControl refreshing={refresh.refreshing} onRefresh={refresh.onRefresh} />}
    >
      <ThemedText accessibilityRole="header" style={styles.title}>Records</ThemedText>

      {state === "error" && (
        <View style={styles.notice}>
          <ThemedText accessibilityRole="alert" style={styles.rowSubtitle}>We couldn’t load your chart summary. Your records are still available below.</ThemedText>
          <Pressable accessibilityRole="button" accessibilityLabel="Try again" onPress={retry} style={styles.linkTarget}>
            <ThemedText style={styles.link}>Try again</ThemedText>
          </Pressable>
        </View>
      )}
      {refreshFailed && (
        <View style={styles.notice}>
          <ThemedText accessibilityRole="alert" style={styles.rowSubtitle}>We couldn’t refresh your records. Showing the last update.</ThemedText>
          <Pressable accessibilityRole="button" accessibilityLabel="Try again" onPress={retry} style={styles.linkTarget}>
            <ThemedText style={styles.link}>Try again</ThemedText>
          </Pressable>
        </View>
      )}

      {state === "empty" && (
        <View style={styles.callout}>
          <View style={styles.calloutIcon}><AppIcon name="calendar" size={24} color={colors.ink} /></View>
          <View style={styles.calloutText}>
            <ThemedText style={styles.rowTitle}>No chart yet</ThemedText>
            <ThemedText style={styles.rowSubtitle}>Your dentist adds your tooth chart and recall date at your first examination.</ThemedText>
          </View>
          <Button title="Book an examination" size="sm" onPress={() => router.push("/(patient)/booking/service-catalog" as never)} style={styles.calloutAction} />
        </View>
      )}

      <Section title="Your dental health" rows={[
        { icon: "grid", title: "Tooth chart", subtitle: toothChartSummary(chart), route: "/(patient)/records/odontogram" },
        { icon: "clock", title: "Oral health activity", subtitle: recallSummary(insights), route: "/(patient)/records/insights" },
      ]} />
      <Section title="Treatment" rows={[
        { icon: "clipboard", title: "Treatment plans", subtitle: "Review and approve your plans", route: "/(patient)/records/plans" },
        { icon: "pill", title: "Prescriptions", subtitle: "Prescriptions from your dentist", route: "/(patient)/records/prescriptions" },
        { icon: "records", title: "Documents", subtitle: "Letters and files your dental team shares", route: "/(patient)/records/vault" },
      ]} />
      <Section title="Paying for treatment" rows={[
        { icon: "creditCard", title: "Payment plans", subtitle: "Ways to spread the cost of treatment", route: "/(patient)/records/financing" },
      ]} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: spacing.gutter, paddingBottom: 32 },
  title: { fontSize: 32, lineHeight: 38, letterSpacing: -0.8, fontWeight: "600", marginTop: 16, marginBottom: 8 },
  section: { marginTop: 32 },
  sectionTitle: { fontSize: 22, lineHeight: 28, letterSpacing: -0.3, fontWeight: "600", marginBottom: 8 },
  row: { flexDirection: "row", alignItems: "center", gap: 16, minHeight: 72, paddingVertical: 12 },
  rowIcon: { width: 48, height: 48, borderRadius: 24, borderWidth: 1, borderColor: "#D6D6D3", alignItems: "center", justifyContent: "center" },
  rowText: { flex: 1, gap: 2 },
  rowTitle: { fontSize: 16, lineHeight: 22, fontWeight: "600", color: colors.label },
  rowSubtitle: { fontSize: 14, lineHeight: 20, color: colors.secondaryLabel },
  pressed: { opacity: 0.7 },
  notice: { gap: 4, marginTop: 16 },
  linkTarget: { minHeight: 44, justifyContent: "center", alignSelf: "flex-start" },
  link: { color: colors.ink, fontSize: 14, lineHeight: 20, fontWeight: "600", textDecorationLine: "underline" },
  callout: { marginTop: 24, padding: 16, borderRadius: 16, backgroundColor: colors.inkSubtle, flexDirection: "row", flexWrap: "wrap", gap: 16 },
  calloutIcon: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.background, alignItems: "center", justifyContent: "center" },
  calloutText: { flex: 1, gap: 4 },
  calloutAction: { width: "100%" },
});
