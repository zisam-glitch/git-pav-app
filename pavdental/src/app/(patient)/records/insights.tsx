import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AppIcon, Button, FlowHeader, Skeleton, ThemedText } from "@/components";
import { usePullToRefresh } from "@/lib/pull-to-refresh";
import { colors, spacing } from "@/theme";
import { useLogBrushingMutation, useOralHealthInsights } from "@/features/hooks/use-dental-api";
import { currentBrushingSlot, isSlotLogged, sessionsLogged, weeklyBrushing } from "@/features/records/brushing";
import { recallSummary } from "@/features/records/records-summary";

// Oral health activity. Header and title follow the accepted Pav/Wise
// detail pattern; rows and label/value pairs follow Wise account details.
// Every figure comes from the API. Clinical measurements are only shown
// when a clinician recorded them; nothing is filled in with healthy-looking
// defaults (MC-4).

const num = (...values: unknown[]): number | null =>
  (values.find((v) => typeof v === "number" && Number.isFinite(v)) as number | undefined) ?? null;

function Measure({ label, value }: { label: string; value: number | null }) {
  return <View style={styles.measure} accessible accessibilityLabel={`${label}: ${value === null ? "not recorded" : `${value}%`}`}>
    <View style={styles.rowText}>
      <ThemedText style={styles.rowTitle}>{label}</ThemedText>
      <ThemedText style={styles.rowSubtitle}>{value === null ? "Not recorded" : "Recorded at your last check-up"}</ThemedText>
    </View>
    <ThemedText style={styles.measureValue}>{value === null ? "—" : `${value}%`}</ThemedText>
  </View>;
}

function SessionDot({ done, label }: { done: boolean; label: string }) {
  return <View accessible accessibilityLabel={`${label}: ${done ? "logged" : "not logged"}`} style={[styles.dot, done && styles.dotDone]}>
    {done && <AppIcon name="check" size={14} color={colors.onInk} />}
  </View>;
}

export default function OralHealthInsightsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const refresh = usePullToRefresh();
  const { data: insightsData, isLoading, isError, refetch } = useOralHealthInsights();
  const logBrushing = useLogBrushingMutation();
  const slot = currentBrushingSlot();
  const loaded = insightsData !== undefined && insightsData !== null;

  const week = weeklyBrushing(insightsData);
  const { logged, possible } = sessionsLogged(week);
  const slotLogged = isSlotLogged(week, slot);
  const plaqueIndex = num(insightsData?.plaqueIndexPercent, insightsData?.summary?.plaqueIndex);
  const bleedingIndex = num(insightsData?.bleedingPercent, insightsData?.summary?.bleedingIndex);
  const adherenceRate = num(insightsData?.summary?.adherencePercent);
  const recallDays = num(insightsData?.recallDaysRemaining);
  const advice: string | null =
    typeof insightsData?.practitionerAdvice === "string" && insightsData.practitionerAdvice.trim()
      ? insightsData.practitionerAdvice.trim()
      : null;
  const sessionName = slot.session === "am" ? "morning" : "evening";
  const book = () => router.push("/(patient)/booking/service-catalog" as never);

  return <View style={[styles.screen, { paddingTop: insets.top }]}>
    <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}
      refreshControl={<RefreshControl refreshing={refresh.refreshing} onRefresh={refresh.onRefresh} />}>
      <FlowHeader insetHandled />
      <ThemedText accessibilityRole="header" style={styles.title}>Oral health activity</ThemedText>
      <ThemedText style={styles.summary}>Your brushing log and the measurements your dentist records.</ThemedText>

      {isError && <View style={styles.notice}>
        <ThemedText accessibilityRole="alert" style={styles.rowSubtitle}>
          {loaded ? "We couldn’t refresh your activity. Showing the last update." : "We couldn't load your insights. Check your connection and try again."}
        </ThemedText>
        <Pressable accessibilityRole="button" accessibilityLabel="Try again" onPress={() => refetch()} style={styles.linkTarget}>
          <ThemedText style={styles.link}>Try again</ThemedText>
        </Pressable>
      </View>}

      {isLoading && !loaded && <View accessibilityLabel="Loading your activity" style={styles.loading}>
        <Skeleton height={72} borderRadius={16} /><Skeleton height={160} borderRadius={16} /><Skeleton height={120} borderRadius={16} />
      </View>}

      {loaded && <>
        <ThemedText accessibilityRole="header" style={styles.sectionTitle}>Next check-up</ThemedText>
        <View style={styles.row}>
          <View style={styles.rowIcon}><AppIcon name="calendar" size={24} color={colors.ink} /></View>
          <View style={styles.rowText}>
            <ThemedText style={styles.rowTitle}>{recallDays === null ? "Not set yet" : recallSummary({ data: insightsData }).replace(/^Next check-up due/, "Due")}</ThemedText>
            <ThemedText style={styles.rowSubtitle}>
              {recallDays === null ? "Your dentist will set your recall at your next visit" : "Recall set by your dentist"}
            </ThemedText>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel={recallDays === null ? "Book a check-up" : "Book early"} onPress={book}
            style={({ pressed }) => [styles.pill, pressed && styles.pressed]}>
            <ThemedText style={styles.pillLabel}>{recallDays === null ? "Book" : "Book early"}</ThemedText>
          </Pressable>
        </View>

        <View style={styles.sectionHeading}>
          <ThemedText accessibilityRole="header" style={styles.sectionTitleInline}>Brushing this week</ThemedText>
          {week.length > 0 && adherenceRate !== null && <ThemedText style={styles.rowSubtitle}>{`${adherenceRate}% goal met`}</ThemedText>}
        </View>
        {/* Google Health "Exercise days" (Mobbin a5cf6aaf): the week's count as one big figure */}
        {week.length > 0 && <ThemedText style={styles.heroCount}>{logged}<ThemedText style={styles.heroUnit}>{` of ${possible} logged`}</ThemedText></ThemedText>}
        <ThemedText style={styles.rowSubtitle}>2 sessions daily (AM + PM, 2 mins each). Goal: 4 mins/day.</ThemedText>
        {week.length > 0 && <View style={styles.week}>
          <View style={styles.weekLabels} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
            <ThemedText style={styles.weekLabel}>AM</ThemedText>
            <ThemedText style={styles.weekLabel}>PM</ThemedText>
          </View>
          {week.map((d) => <View key={d.day} style={styles.weekDay}>
            <SessionDot done={d.am} label={`${d.day} morning`} />
            <SessionDot done={d.pm} label={`${d.day} evening`} />
            <ThemedText style={[styles.dayLabel, d.day === slot.day && styles.today]}>{d.day}</ThemedText>
          </View>)}
        </View>}
        {logged === 0 && <ThemedText style={[styles.rowSubtitle, styles.emptyWeek]}>No brushing sessions logged this week.</ThemedText>}
        {slotLogged
          ? <View style={styles.loggedRow} accessible accessibilityLabel={`This ${sessionName}'s brush is logged`}>
              <AppIcon name="checkCircle" size={20} color={colors.success} />
              <ThemedText style={styles.loggedLabel}>This {sessionName}’s brush is logged</ThemedText>
            </View>
          : <Button
              title={slot.session === "am" ? "Log this morning's brush (2 min)" : "Log this evening's brush (2 min)"}
              variant="secondary"
              loading={logBrushing.isPending}
              disabled={logBrushing.isPending}
              onPress={() => logBrushing.mutate({ ...slot, durationSec: 120 })}
              style={styles.logButton}
            />}
        {logBrushing.isError && <ThemedText accessibilityRole="alert" style={styles.errorText}>That didn't save. Please try again.</ThemedText>}

        <ThemedText accessibilityRole="header" style={styles.sectionTitle}>Measured at your check-up</ThemedText>
        <Measure label="Plaque index" value={plaqueIndex} />
        <Measure label="Bleeding on probe" value={bleedingIndex} />

        {advice && <>
          <ThemedText accessibilityRole="header" style={styles.sectionTitle}>Advice from your dentist</ThemedText>
          <ThemedText style={styles.advice}>{advice}</ThemedText>
        </>}
      </>}
    </ScrollView>
  </View>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: spacing.gutter },
  title: { fontSize: 32, lineHeight: 38, letterSpacing: -0.8, fontWeight: "600", marginTop: 16 },
  summary: { fontSize: 16, lineHeight: 24, color: colors.secondaryLabel, marginTop: 8 },
  notice: { gap: 4, marginTop: 16 },
  linkTarget: { minHeight: 44, justifyContent: "center", alignSelf: "flex-start" },
  link: { color: colors.ink, fontSize: 14, lineHeight: 20, fontWeight: "600", textDecorationLine: "underline" },
  loading: { gap: 16, marginTop: 32 },
  sectionTitle: { fontSize: 22, lineHeight: 28, letterSpacing: -0.3, fontWeight: "600", marginTop: 24, marginBottom: 4 },
  sectionHeading: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: 12, marginTop: 24, marginBottom: 4 },
  sectionTitleInline: { fontSize: 22, lineHeight: 28, letterSpacing: -0.3, fontWeight: "600", flexShrink: 1 },
  row: { flexDirection: "row", alignItems: "center", gap: 16, minHeight: 72, paddingVertical: 12 },
  rowIcon: { width: 48, height: 48, borderRadius: 24, borderWidth: 1, borderColor: colors.separator, alignItems: "center", justifyContent: "center" },
  rowText: { flex: 1, gap: 2 },
  rowTitle: { fontSize: 16, lineHeight: 24, fontWeight: "600", color: colors.label },
  rowSubtitle: { fontSize: 14, lineHeight: 20, color: colors.secondaryLabel },
  pill: { minHeight: 32, paddingHorizontal: 12, borderRadius: 16, backgroundColor: colors.accentSubtle, justifyContent: "center" },
  pillLabel: { fontSize: 14, lineHeight: 20, fontWeight: "600", color: colors.ink },
  pressed: { opacity: 0.7 },
  // The week grid sits straight on the canvas, as in the reference: no frame or panel
  week: { flexDirection: "row", alignItems: "flex-start", gap: 4, marginTop: 16 },
  heroCount: { fontSize: 40, lineHeight: 46, letterSpacing: -1, fontWeight: "700", color: colors.label, marginTop: 4 },
  heroUnit: { fontSize: 18, lineHeight: 24, letterSpacing: 0, fontWeight: "600", color: colors.label },
  weekLabels: { width: 28, gap: 8 },
  weekLabel: { height: 32, lineHeight: 32, fontSize: 12, fontWeight: "600", color: colors.secondaryLabel },
  weekDay: { flex: 1, alignItems: "center", gap: 8 },
  dot: { width: 32, height: 32, borderRadius: 16, borderWidth: 1, borderColor: colors.inputUnderline, backgroundColor: colors.background, alignItems: "center", justifyContent: "center" },
  dotDone: { backgroundColor: colors.ink, borderColor: colors.ink },
  dayLabel: { fontSize: 12, lineHeight: 16, color: colors.secondaryLabel },
  today: { color: colors.ink, fontWeight: "700" },
  emptyWeek: { marginTop: 8 },
  logButton: { marginTop: 16 },
  loggedRow: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 48, marginTop: 8 },
  loggedLabel: { fontSize: 16, lineHeight: 22, fontWeight: "600", color: colors.success },
  errorText: { fontSize: 14, lineHeight: 20, color: colors.danger, marginTop: 8 },
  // Wise label/value rows: 72pt, no dividers
  measure: { flexDirection: "row", alignItems: "center", gap: 16, minHeight: 72, paddingVertical: 12 },
  measureValue: { fontSize: 20, lineHeight: 26, fontWeight: "600", color: colors.ink },
  advice: { fontSize: 16, lineHeight: 24, color: colors.label },
});
