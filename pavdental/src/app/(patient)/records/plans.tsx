import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AppIcon, EmptyState, FlowHeader, Skeleton, ThemedText } from "@/components";
import { usePullToRefresh } from "@/lib/pull-to-refresh";
import { colors, spacing } from "@/theme";
import { ukDateLabel } from "@/features/booking/uk-time";
import { useTreatmentPlans } from "@/features/hooks/use-dental-api";
import { useCurrentUser } from "@/features/auth/auth-store";
import { planListStatus } from "@/features/records/plan-actions";
import { formatGbp } from "@/lib/money";

// Treatment plans list. One row per plan, Wise activity-list style
// (Mobbin dbd8e658): title, who and when, total and status. Items, costs and
// the read confirmation live on the plan's own screen.

interface PlanLike {
  id: string;
  title: string;
  status?: string;
  patientSignedAt?: string | null;
  createdAt: string;
  totalCostPence?: number;
  items?: unknown[];
  clinician?: { fullName?: string } | null;
}

function PlanRow({ plan }: { plan: PlanLike }) {
  const router = useRouter();
  const status = planListStatus(plan);
  const date = ukDateLabel(new Date(plan.createdAt), { day: "numeric", month: "short", year: "numeric" });
  const who = plan.clinician?.fullName || "Your clinician";
  const steps = plan.items?.length ?? 0;
  return <Pressable accessibilityRole="button"
    accessibilityLabel={`${plan.title}, ${formatGbp(plan.totalCostPence || 0)}, ${status}. From ${who} on ${date}. Open plan`}
    onPress={() => router.push({ pathname: "/(patient)/records/plans/[id]" as never, params: { id: plan.id } })}
    style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
    <View style={styles.rowIcon}><AppIcon name="clipboard" size={24} color={colors.ink} /></View>
    <View style={styles.rowText}>
      <ThemedText style={styles.rowTitle}>{plan.title}</ThemedText>
      <ThemedText style={styles.rowSubtitle}>{who} · {date} · {steps} {steps === 1 ? "step" : "steps"}</ThemedText>
    </View>
    <View style={styles.trailing}>
      <ThemedText style={styles.amount}>{formatGbp(plan.totalCostPence || 0)}</ThemedText>
      <ThemedText style={[styles.status, status === "Awaiting review" && styles.statusOpen, status === "Declined" && styles.statusDeclined]}>{status}</ThemedText>
    </View>
  </Pressable>;
}

export default function TreatmentPlansScreen() {
  const insets = useSafeAreaInsets();
  const refresh = usePullToRefresh();
  const userId = useCurrentUser()?.id || "";
  const { data: apiPlans, isLoading, isError, refetch } = useTreatmentPlans(userId);
  const plans = (apiPlans ?? []) as PlanLike[];
  const loaded = apiPlans !== undefined;
  const awaiting = plans.filter((p) => planListStatus(p) === "Awaiting review").length;

  return <View style={[styles.screen, { paddingTop: insets.top }]}>
    <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}
      refreshControl={<RefreshControl refreshing={refresh.refreshing} onRefresh={refresh.onRefresh} />}>
      <FlowHeader insetHandled />
      <ThemedText accessibilityRole="header" style={styles.title}>Treatment plans</ThemedText>
      {loaded && plans.length > 0 && <ThemedText style={styles.summary}>
        {plans.length} {plans.length === 1 ? "plan" : "plans"} from your dental team{awaiting ? ` · ${awaiting} awaiting review` : ""}
      </ThemedText>}

      {isError && <View style={styles.notice}>
        <ThemedText accessibilityRole="alert" style={styles.rowSubtitle}>
          {loaded ? "We couldn’t refresh your plans. Showing the last update." : "Could not load treatment plans. Please try again."}
        </ThemedText>
        <Pressable accessibilityRole="button" accessibilityLabel="Try again" onPress={() => refetch()} style={styles.linkTarget}>
          <ThemedText style={styles.link}>Try again</ThemedText>
        </Pressable>
      </View>}

      {isLoading && !loaded && <View accessibilityLabel="Loading treatment plans" style={styles.loading}>
        {[0, 1].map((k) => <View key={k} style={styles.skeletonRow}>
          <Skeleton width={48} height={48} borderRadius={24} />
          <View style={styles.rowText}><Skeleton width="70%" height={18} /><Skeleton width="50%" height={14} /></View>
        </View>)}
      </View>}

      {loaded && plans.length === 0 && <View style={styles.empty}>
        <EmptyState illustration="plans" heading="No treatment plans" body="Plans prescribed by your clinician will appear here." icon="clipboard" />
      </View>}

      {plans.length > 0 && <View style={styles.list}>
        <View style={styles.listHeading}>
          <ThemedText style={styles.rowSubtitle}>Newest first</ThemedText>
          <ThemedText style={styles.rowSubtitle}>Estimated total</ThemedText>
        </View>
        {[...plans].sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt)).map((p) => <PlanRow key={p.id} plan={p} />)}
        <ThemedText style={[styles.rowSubtitle, styles.footnote]}>
          Itemised estimate of the treatment your dentist recommends. Your dentist will go through it with you before treatment starts.
        </ThemedText>
      </View>}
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
  loading: { gap: 24, marginTop: 32 },
  skeletonRow: { flexDirection: "row", gap: 16, alignItems: "center" },
  empty: { marginTop: 32 },
  list: { marginTop: 24 },
  listHeading: { flexDirection: "row", justifyContent: "space-between", borderBottomWidth: 1, borderBottomColor: colors.separator, paddingBottom: 10 },
  // Wise "Cash" balances list (Mobbin a107df4b): 72pt two-line rows, value on the right
  row: { flexDirection: "row", alignItems: "center", gap: 16, minHeight: 72, paddingVertical: 12 },
  rowIcon: { width: 48, height: 48, borderRadius: 24, borderWidth: 1, borderColor: "#D6D6D3", alignItems: "center", justifyContent: "center" },
  rowText: { flex: 1, gap: 2 },
  rowTitle: { fontSize: 16, lineHeight: 22, fontWeight: "600", color: colors.label },
  rowSubtitle: { fontSize: 14, lineHeight: 20, color: colors.secondaryLabel },
  trailing: { alignItems: "flex-end", gap: 2, maxWidth: 128 },
  amount: { fontSize: 16, lineHeight: 22, fontWeight: "600", color: colors.label },
  status: { fontSize: 14, lineHeight: 20, color: colors.secondaryLabel, textAlign: "right" },
  statusOpen: { color: colors.ink, fontWeight: "600" },
  statusDeclined: { color: colors.danger },
  footnote: { marginTop: 16, borderTopWidth: 1, borderTopColor: colors.separator, paddingTop: 16 },
  pressed: { opacity: 0.7 },
});
