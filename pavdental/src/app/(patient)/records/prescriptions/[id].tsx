import type { ReactNode } from "react";
import { Alert, Linking, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AppIcon, Button, EmptyState, FlowHeader, Skeleton, ThemedText } from "@/components";
import { colors, spacing } from "@/theme";
import { ukDateLabel } from "@/features/booking/uk-time";
import { usePatientPrescriptions, usePrescriptionPdfLinkMutation } from "@/features/hooks/use-dental-api";
import { useCurrentUser } from "@/features/auth/auth-store";
import { normalizePrescription } from "@/features/records/prescription-normalize";
import { PRACTICE_CONFIG } from "@/config/practice";

// Prescription detail. Wise detail pattern (Mobbin db8670cd): large title,
// status, then label/value pairs. Clinical wording and actions are unchanged.

function Pair({ label, children }: { label: string; children: ReactNode }) {
  return <View style={styles.pair}>
    <ThemedText style={styles.pairLabel}>{label}</ThemedText>
    {children}
  </View>;
}

export default function PrescriptionDetailScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const userId = useCurrentUser()?.id || "";
  const { data: rawList, isLoading, isError, refetch } = usePatientPrescriptions(userId);
  const pdfLinkMutation = usePrescriptionPdfLinkMutation();
  const openingPdf = pdfLinkMutation.isPending;

  // The PDF opens in the phone's browser through a link that works for five
  // minutes, so it can be printed or shared with a pharmacy.
  const openPdf = async (prescriptionId: string) => {
    try {
      const { url } = await pdfLinkMutation.mutateAsync(prescriptionId);
      await Linking.openURL(url);
    } catch (err: any) {
      Alert.alert("Couldn't open the prescription", err?.message || "Please try again.");
    }
  };

  const frame = (body: ReactNode) => <View style={[styles.screen, { paddingTop: insets.top }]}>
    <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}>
      <FlowHeader insetHandled />{body}
    </ScrollView>
  </View>;

  if (isLoading && rawList === undefined) {
    return frame(<View accessibilityLabel="Loading prescription" style={styles.loading}>
      <Skeleton width="70%" height={32} /><Skeleton width="50%" height={18} /><Skeleton height={140} borderRadius={16} />
    </View>);
  }

  if (isError && rawList === undefined) {
    return frame(<View style={styles.notice}>
      <ThemedText accessibilityRole="alert" style={styles.muted}>
        We couldn't load this prescription. Check your connection and try again.
      </ThemedText>
      <Pressable accessibilityRole="button" accessibilityLabel="Try again" onPress={() => refetch()} style={styles.linkTarget}>
        <ThemedText style={styles.link}>Try again</ThemedText>
      </Pressable>
    </View>);
  }

  const prescriptions = Array.isArray(rawList) ? rawList.map(normalizePrescription) : [];
  // Never show a different prescription than the one asked for.
  const rx = prescriptions.find((p) => p.id === id);

  if (!rx) {
    return frame(<View style={styles.empty}>
      <EmptyState
        illustration="notFound"
        heading="Prescription not found"
        body="This prescription may have been removed."
        actionLabel="Back to prescriptions"
        onAction={() => router.back()}
        icon="pill"
      />
    </View>);
  }

  const issued = rx.issuedIso
    ? ukDateLabel(new Date(rx.issuedIso), { day: "numeric", month: "long", year: "numeric" })
    : "date not recorded";
  const active = rx.status === "active";

  return frame(<>
    <ThemedText accessibilityRole="header" style={styles.title}>{rx.drugName}{rx.strength ? ` ${rx.strength}` : ""}</ThemedText>
    <ThemedText style={styles.summary}>{rx.form ? `${rx.form} · ` : ""}Issued {issued}</ThemedText>
    <View style={styles.statusRow}>
      <View style={[styles.statusDot, active && styles.statusDotActive]} />
      <ThemedText style={styles.statusText}>{active ? "Active" : "Completed"}</ThemedText>
    </View>

    {isError && <View style={styles.notice}>
      <ThemedText accessibilityRole="alert" style={styles.muted}>We couldn’t refresh this prescription. Showing the last update.</ThemedText>
      <Pressable accessibilityRole="button" accessibilityLabel="Try again" onPress={() => refetch()} style={styles.linkTarget}>
        <ThemedText style={styles.link}>Try again</ThemedText>
      </Pressable>
    </View>}

    <ThemedText accessibilityRole="header" style={styles.sectionTitle}>How to take it</ThemedText>
    <Pair label="Dose"><ThemedText style={styles.value}>{rx.dosage}</ThemedText></Pair>
    <Pair label="Course"><ThemedText style={styles.value}>{rx.course}</ThemedText></Pair>
    {rx.notes ? <Pair label="Notes"><ThemedText style={styles.value}>{rx.notes}</ThemedText></Pair> : null}

    <ThemedText accessibilityRole="header" style={styles.sectionTitle}>Dispensing</ThemedText>
    <Pair label="Pharmacy"><ThemedText style={styles.value}>{rx.pharmacy}</ThemedText></Pair>
    <Pair label="Prescribed by"><ThemedText style={styles.value}>{rx.prescriber}</ThemedText></Pair>
    {rx.reference ? <Pair label="Reference"><ThemedText variant="mono" style={styles.value}>{rx.reference}</ThemedText></Pair> : null}
    {active ? (
      <View style={styles.refill}>
        <AppIcon name="refresh" size={20} color={colors.ink} />
        <ThemedText style={styles.refillText}>
          {rx.refillsRemaining > 0
            ? `${rx.refillsRemaining} refill${rx.refillsRemaining !== 1 ? "s" : ""} remaining — request from the practice.`
            : "Course in progress — contact the practice for a repeat."}
        </ThemedText>
      </View>
    ) : null}

    <View style={styles.actions}>
      {rx.hasPdf ? <>
        <Button
          title={openingPdf ? "Opening…" : "Open prescription PDF"}
          size="lg"
          loading={openingPdf}
          accessibilityLabel="Open your prescription PDF"
          onPress={() => openPdf(rx.id)}
        />
        <ThemedText style={styles.muted}>
          This copy is for your records. To collect your medicine, take the paper copy your dentist signed to the pharmacy.
        </ThemedText>
      </> : null}
      <Button
        title={`Call the practice (${PRACTICE_CONFIG.phone})`}
        variant="secondary"
        size="lg"
        accessibilityLabel="Call Pav Dental practice"
        onPress={() => Linking.openURL(PRACTICE_CONFIG.telUrl).catch(() => {})}
      />
    </View>
  </>);
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: spacing.gutter },
  title: { fontSize: 32, lineHeight: 38, letterSpacing: -0.8, fontWeight: "600", marginTop: 16, color: colors.label },
  summary: { fontSize: 16, lineHeight: 24, color: colors.secondaryLabel, marginTop: 8 },
  statusRow: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 12 },
  statusDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.inputUnderline },
  statusDotActive: { backgroundColor: colors.successFill },
  statusText: { fontSize: 14, lineHeight: 20, fontWeight: "600", color: colors.label },
  loading: { gap: 12, marginTop: 16 },
  empty: { marginTop: 32 },
  notice: { gap: 4, marginTop: 16 },
  linkTarget: { minHeight: 44, justifyContent: "center", alignSelf: "flex-start" },
  link: { color: colors.ink, fontSize: 14, lineHeight: 20, fontWeight: "600", textDecorationLine: "underline" },
  // Wise scheduled-transfer details (Mobbin 5f8e84f9): a quiet 14pt heading over a
  // rule, then label-over-value pairs with air between them and no rules
  sectionTitle: { fontSize: 14, lineHeight: 20, color: colors.secondaryLabel, marginTop: 32, marginBottom: 8, paddingBottom: 8, borderBottomWidth: 1, borderBottomColor: colors.separator },
  pair: { gap: 4, paddingVertical: 10 },
  pairLabel: { fontSize: 14, lineHeight: 20, color: colors.secondaryLabel },
  value: { fontSize: 16, lineHeight: 22, color: colors.label },
  refill: { flexDirection: "row", alignItems: "center", gap: 12, marginTop: 16, padding: 16, borderRadius: 16, backgroundColor: colors.systemBackground },
  refillText: { flex: 1, fontSize: 14, lineHeight: 20, color: colors.label },
  muted: { fontSize: 14, lineHeight: 20, color: colors.secondaryLabel },
  actions: { gap: 12, marginTop: 32 },
});
