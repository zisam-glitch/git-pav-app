import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AppIcon, EmptyState, FlowHeader, Skeleton, ThemedText } from "@/components";
import { usePullToRefresh } from "@/lib/pull-to-refresh";
import { colors, spacing } from "@/theme";
import { ukDateLabel } from "@/features/booking/uk-time";
import { usePatientPrescriptions } from "@/features/hooks/use-dental-api";
import { useCurrentUser } from "@/features/auth/auth-store";
import { normalizePrescription, type NormalizedPrescription } from "@/features/records/prescription-normalize";

export { normalizePrescription };

// Prescriptions list. Each prescription is an outlined card like Zocdoc's
// Medications list (Mobbin 0a4c7d41): icon, name and status on top, a rule, then
// how to take it. Grouped into Active and Past courses. Every value comes from the record; missing fields
// read "Not recorded" (MC-4).

function issuedLabel(rx: NormalizedPrescription): string {
  return rx.issuedIso
    ? `Issued ${ukDateLabel(new Date(rx.issuedIso), { day: "numeric", month: "short", year: "numeric" })}`
    : "Issue date not recorded";
}

function PrescriptionRow({ rx }: { rx: NormalizedPrescription }) {
  const router = useRouter();
  const name = `${rx.drugName}${rx.strength ? ` ${rx.strength}` : ""}`;
  const status = rx.status === "active" ? "Active" : "Completed";
  return <Pressable accessibilityRole="button"
    accessibilityLabel={`Prescription ${name}, ${status}. ${rx.dosage}, ${rx.course}. ${issuedLabel(rx)}. Open details`}
    onPress={() => router.push({ pathname: "/(patient)/records/prescriptions/[id]" as never, params: { id: rx.id } })}
    style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
    <View style={styles.cardHeader}>
      <View style={styles.rowIcon}><AppIcon name="pill" size={20} color={colors.ink} /></View>
      <ThemedText style={[styles.rowTitle, styles.rowText]}>{name}</ThemedText>
      <View style={styles.trailing}>
        <ThemedText style={[styles.status, rx.status === "active" && styles.statusActive]}>{status}</ThemedText>
        <AppIcon name="chevronRight" size={16} color={colors.ink} />
      </View>
    </View>
    <View style={styles.cardBody}>
      <ThemedText style={styles.cardValue}>{rx.dosage} · {rx.course}</ThemedText>
      <ThemedText style={styles.rowSubtitle}>{issuedLabel(rx)}</ThemedText>
    </View>
  </Pressable>;
}

function Section({ title, items }: { title: string; items: NormalizedPrescription[] }) {
  if (!items.length) return null;
  return <View style={styles.section}>
    <ThemedText accessibilityRole="header" style={styles.sectionTitle}>{title}</ThemedText>
    {items.map((rx) => <PrescriptionRow key={rx.id} rx={rx} />)}
  </View>;
}

export default function PrescriptionsScreen() {
  const insets = useSafeAreaInsets();
  const refresh = usePullToRefresh();
  const userId = useCurrentUser()?.id || "";
  const { data: rawList, isLoading, isError, refetch } = usePatientPrescriptions(userId);
  const loaded = rawList !== undefined;
  const prescriptions: NormalizedPrescription[] = Array.isArray(rawList) ? rawList.map(normalizePrescription) : [];
  const byNewest = (a: NormalizedPrescription, b: NormalizedPrescription) =>
    (b.issuedIso ? Date.parse(b.issuedIso) : 0) - (a.issuedIso ? Date.parse(a.issuedIso) : 0);
  const active = prescriptions.filter((rx) => rx.status === "active").sort(byNewest);
  const past = prescriptions.filter((rx) => rx.status !== "active").sort(byNewest);

  return <View style={[styles.screen, { paddingTop: insets.top }]}>
    <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}
      refreshControl={<RefreshControl refreshing={refresh.refreshing} onRefresh={refresh.onRefresh} />}>
      <FlowHeader insetHandled />
      <ThemedText accessibilityRole="header" style={styles.title}>Prescriptions</ThemedText>
      {prescriptions.length > 0 && <ThemedText style={styles.summary}>
        {active.length} active · {past.length} past {past.length === 1 ? "course" : "courses"}
      </ThemedText>}

      {isError && <View style={styles.notice}>
        <ThemedText accessibilityRole="alert" style={styles.rowSubtitle}>
          {loaded ? "We couldn’t refresh your prescriptions. Showing the last update." : "We couldn't load your prescriptions. Check your connection and try again."}
        </ThemedText>
        <Pressable accessibilityRole="button" accessibilityLabel="Try again" onPress={() => refetch()} style={styles.linkTarget}>
          <ThemedText style={styles.link}>Try again</ThemedText>
        </Pressable>
      </View>}

      {isLoading && !loaded && <View accessibilityLabel="Loading prescriptions" style={styles.loading}>
        {[0, 1].map((k) => <View key={k} style={styles.skeletonRow}>
          <Skeleton width={48} height={48} borderRadius={24} />
          <View style={styles.rowText}><Skeleton width="60%" height={18} /><Skeleton width="80%" height={14} /></View>
        </View>)}
      </View>}

      {loaded && prescriptions.length === 0 && <View style={styles.empty}>
        <EmptyState illustration="writing" heading="No prescriptions" body="Prescriptions issued by your dentist will appear here." icon="pill" />
      </View>}

      <Section title="Active" items={active} />
      <Section title="Past courses" items={past} />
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
  section: { marginTop: 32 },
  sectionTitle: { fontSize: 22, lineHeight: 28, letterSpacing: -0.3, fontWeight: "600", marginBottom: 12 },
  card: { borderWidth: 1, borderColor: colors.separator, borderRadius: 12, borderCurve: "continuous", backgroundColor: colors.background, marginBottom: 12 },
  cardHeader: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.separator },
  cardBody: { gap: 2, paddingHorizontal: 16, paddingVertical: 12 },
  cardValue: { fontSize: 16, lineHeight: 22, color: colors.label },
  rowIcon: { width: 40, height: 40, borderRadius: 20, borderWidth: 1, borderColor: "#D6D6D3", alignItems: "center", justifyContent: "center" },
  rowText: { flex: 1, gap: 2 },
  rowTitle: { fontSize: 16, lineHeight: 22, fontWeight: "600", color: colors.label },
  rowSubtitle: { fontSize: 14, lineHeight: 20, color: colors.secondaryLabel },
  trailing: { flexDirection: "row", alignItems: "center", gap: 8 },
  status: { fontSize: 14, lineHeight: 20, color: colors.secondaryLabel },
  statusActive: { color: colors.ink, fontWeight: "600" },
  pressed: { opacity: 0.7 },
});
