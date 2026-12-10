import { reportCaughtError } from "@/lib/caught-errors";
import { declinePlan, decisionFromStatus, findPlan, planBadge, prescribedBy, signPlan } from "@/features/records/plan-actions";
import React, { useState, useEffect } from "react";
import { ukDateLabel, ukTime } from "@/features/booking/uk-time";
import { View, StyleSheet, ScrollView, Pressable, Modal } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as LocalAuthentication from "expo-local-authentication";
import { safeHaptics } from "@/lib/haptics";
import { ThemedText, Card, Button, AppIcon, ConfirmSheet, Toast, CheckboxMark, FlowHeader, Skeleton, bottomSpace } from "@/components";
import { colors, spacing, radius } from "@/theme";
import { toothLabel } from "@/features/records/tooth-number";
import {
  useTreatmentPlans,
  useSignTreatmentPlanMutation,
  useDeclineTreatmentPlanMutation,
  useServices,
} from "@/features/hooks/use-dental-api";
import { useCurrentUser } from "@/features/auth/auth-store";
import { formatGbp } from "@/lib/money";
import { useBookingStore } from "@/features/booking/booking-store";
import { bookingChannelFor, firstBookingStep } from "@/features/booking/start-booking";
import { serviceForPlanItem } from "@/features/booking/plan-booking";

// ─── Treatment plan detail — items, costs, progress, accept/decline ───────────
// Reference pattern: Neo Financial Contract Confirmation & Aspen Clinical E-Sign.
// Reachable from the Plans list. "Accepting" records that the patient read the
// plan (decisions log D-06); consent to treatment is taken in person.

export default function TreatmentPlanDetailScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id, signSheet } = useLocalSearchParams<{ id: string; signSheet?: string }>();
  const user = useCurrentUser();
  const { setService, setChannel } = useBookingStore();
  const userId = user?.id || "";
  const { data: apiPlans, isLoading, isError, refetch } = useTreatmentPlans(userId);
  const { data: services = [] } = useServices();
  const signPlanMutation = useSignTreatmentPlanMutation(userId);
  const declinePlanMutation = useDeclineTreatmentPlanMutation(userId);

  const [confirmDecision, setConfirmDecision] = useState<"decline" | null>(null);
  const [showSignSheet, setShowSignSheet] = useState(false);
  const [decision, setDecision] = useState<"accepted" | "declined" | null>(null);
  const [signedInfo, setSignedInfo] = useState<{
    signedAt: string;
    hash: string;
    signerName: string;
  } | null>(null);
  // Owner decision (1 Dec 2026): the read confirmation is an active choice, so the box starts unticked.
  const [consentChecked, setConsentChecked] = useState(false);
  const [toast, setToast] = useState<{ message: string; tone: "success" | "error" } | null>(null);

  useEffect(() => {
    if (signSheet === "true") {
      setShowSignSheet(true);
    }
  }, [signSheet]);

  const plan = findPlan(apiPlans, id);

  // A plan answered on an earlier visit shows that answer, not the buttons again.
  useEffect(() => {
    const earlier = decisionFromStatus(plan?.status);
    if (earlier) setDecision(earlier);
  }, [plan?.status]);

  const frame = (body: React.ReactNode) => <View style={[styles.container, { paddingTop: insets.top }]}>
    <View style={styles.content}><FlowHeader insetHandled />{body}</View>
  </View>;

  if (isLoading && apiPlans === undefined) {
    return frame(<View accessibilityLabel="Loading treatment plan" style={styles.loading}>
      <Skeleton width="70%" height={32} /><Skeleton width="50%" height={18} /><Skeleton height={160} borderRadius={16} />
    </View>);
  }

  if (isError && apiPlans === undefined) {
    return frame(<View style={styles.notice}>
      <ThemedText accessibilityRole="alert" style={styles.muted}>
        We couldn't load this treatment plan. Check your connection and try again.
      </ThemedText>
      <Pressable accessibilityRole="button" accessibilityLabel="Try again" onPress={() => refetch()} style={styles.linkTarget}>
        <ThemedText style={styles.link}>Try again</ThemedText>
      </Pressable>
    </View>);
  }

  if (!plan) {
    return frame(<View style={styles.notice}>
      <ThemedText variant="body" style={styles.muted}>
        This treatment plan is no longer available.
      </ThemedText>
      <Button title="Back to plans" variant="secondary" onPress={() => router.back()} />
    </View>);
  }

  const items = plan.items || [];
  const totalCostPence: number = plan.totalCostPence || 0;

  const prescribed = prescribedBy(plan.clinician);
  const created = ukDateLabel(new Date(plan.createdAt), {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  const handleDecline = async () => {
    const outcome = await declinePlan({ decline: (planId) => declinePlanMutation.mutateAsync(planId) }, plan.id);
    setConfirmDecision(null);
    if (outcome.kind === "declined") {
      setDecision("declined");
      setToast({ message: "Treatment plan declined — clinician notified", tone: "success" });
      return;
    }
    reportCaughtError(outcome.error, "treatment plan decline failed");
    setToast({ message: outcome.message, tone: "error" });
  };

  const formatSignedAt = (when: Date) =>
    ukTime(when) +
    ", " +
    ukDateLabel(when, { day: "numeric", month: "short", year: "numeric" });

  const handleSignPlan = async () => {
    const outcome = await signPlan(
      {
        // Face ID or fingerprint where the phone has it; no check where it does not (web).
        verifyIdentity: async () => {
          const hasHardware = await LocalAuthentication.hasHardwareAsync();
          const isEnrolled = await LocalAuthentication.isEnrolledAsync();
          if (!hasHardware || !isEnrolled) return "unavailable";
          const auth = await LocalAuthentication.authenticateAsync({
            promptMessage: "Confirm it's you",
            fallbackLabel: "Use passcode",
            disableDeviceFallback: false,
          });
          return auth.success ? "verified" : "cancelled";
        },
        sign: (input) => signPlanMutation.mutateAsync(input),
      },
      plan.id,
      user
    );

    if (outcome.kind === "not-verified") {
      setToast({ message: "Biometric verification was cancelled or failed.", tone: "error" });
      return;
    }
    setShowSignSheet(false);
    if (outcome.kind === "failed") {
      reportCaughtError(outcome.error, "treatment plan sign failed");
      setToast({ message: outcome.message, tone: "error" });
      return;
    }
    safeHaptics.notificationAsync("success").catch(() => {});
    setSignedInfo({
      signedAt: formatSignedAt(outcome.signedAt ? new Date(outcome.signedAt) : new Date()),
      hash: outcome.hash,
      signerName: outcome.signerName,
    });
    setDecision("accepted");
    setToast({
      message: "Plan acknowledged — you've confirmed you've read this plan. Consent to treatment will be taken in person at your visit.",
      tone: "success",
    });
  };

  const handleBookFirstAppointment = () => {
    const matchedService = serviceForPlanItem(items[0]?.description ?? plan.title, services);

    if (matchedService) {
      setService(matchedService);
      const channel = bookingChannelFor(matchedService);
      setChannel(channel);
      router.push(firstBookingStep(channel) as never);
    } else {
      router.push("/(patient)/booking/service-catalog" as never);
    }
  };

  const badge = planBadge(decision);
  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {toast ? <Toast message={toast.message} tone={toast.tone} onDismiss={() => setToast(null)} /> : null}

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <FlowHeader insetHandled />
        <ThemedText accessibilityRole="header" style={styles.title}>{plan.title}</ThemedText>
        <ThemedText style={styles.summary}>Prescribed by {prescribed} · {created}</ThemedText>
        <View style={styles.statusRow}>
          <View style={[styles.statusDot, badge.variant === "success" && styles.dotRead, badge.variant === "danger" && styles.dotDeclined]} />
          <ThemedText style={styles.statusText}>{badge.label}</ThemedText>
        </View>

        {isError ? <View style={styles.notice}>
          <ThemedText accessibilityRole="alert" style={styles.muted}>We couldn’t refresh this plan. Showing the last update.</ThemedText>
          <Pressable accessibilityRole="button" accessibilityLabel="Try again" onPress={() => refetch()} style={styles.linkTarget}>
            <ThemedText style={styles.link}>Try again</ThemedText>
          </Pressable>
        </View> : null}

        {/* Read confirmation, shown after confirming in this visit */}
        {decision === "accepted" && signedInfo ? (
          <View style={styles.confirmation}>
            <View style={styles.confirmationHeader}>
              <AppIcon name="shieldCheck" size={24} color={colors.success} />
              <View style={styles.flex}>
                <ThemedText style={styles.rowTitle}>You've confirmed you read this plan</ThemedText>
                <ThemedText style={styles.muted}>Your dentist will go through it with you and take your consent in person</ThemedText>
              </View>
            </View>
            <View style={styles.detailPair}>
              <ThemedText style={styles.detailLabel}>Confirmed by</ThemedText>
              <ThemedText style={styles.detailValue}>{signedInfo.signerName}</ThemedText>
            </View>
            <View style={styles.detailPair}>
              <ThemedText style={styles.detailLabel}>Confirmed at</ThemedText>
              <ThemedText style={styles.detailValue}>{signedInfo.signedAt}</ThemedText>
            </View>
            <View style={styles.detailPair}>
              <ThemedText style={styles.detailLabel}>Record reference</ThemedText>
              <ThemedText variant="mono" style={styles.detailValue}>{signedInfo.hash || "Recorded on our servers"}</ThemedText>
            </View>
            <Button title="Book first treatment appointment" arrow variant="primary" size="lg" onPress={handleBookFirstAppointment} />
          </View>
        ) : null}

        <View style={styles.sectionHeading}>
          <ThemedText accessibilityRole="header" style={styles.sectionTitle}>What's included</ThemedText>
          <ThemedText style={styles.muted}>{items.length} {items.length === 1 ? "step" : "steps"}</ThemedText>
        </View>
        {items.map((item) => (
          <View key={item.id} style={styles.itemRow} accessible
            accessibilityLabel={`${item.description}${item.toothNumber ? `, ${toothLabel(item.toothNumber)}` : ""}, ${formatGbp(item.costPence || 0)}`}>
            <View style={styles.flex}>
              <ThemedText style={styles.rowTitle}>{item.description}</ThemedText>
              <ThemedText style={styles.muted}>#{item.code}{item.toothNumber ? ` · ${toothLabel(item.toothNumber)}` : ""}</ThemedText>
            </View>
            <ThemedText style={styles.itemAmount}>{formatGbp(item.costPence || 0)}</ThemedText>
          </View>
        ))}

        <View style={styles.totalRow}>
          <ThemedText style={styles.rowTitle}>Total treatment estimate</ThemedText>
          <ThemedText style={styles.totalAmount}>{formatGbp(totalCostPence)}</ThemedText>
        </View>
        {totalCostPence > 0 ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Ask about payment plans, learn more"
            onPress={() => router.push("/(patient)/records/financing" as never)}
            style={({ pressed }) => [styles.financeRow, pressed && { opacity: 0.7 }]}
          >
            <View style={styles.rowIcon}><AppIcon name="creditCard" size={24} color={colors.ink} /></View>
            <View style={styles.flex}>
              <ThemedText style={styles.rowTitle}>Ask about payment plans</ThemedText>
              <ThemedText style={styles.muted}>Learn more</ThemedText>
            </View>
            <AppIcon name="chevronRight" size={16} color={colors.ink} />
          </Pressable>
        ) : null}
      </ScrollView>

      {/* Decision footer */}
      {!decision ? (
        <View style={[styles.footerBar, { paddingBottom: bottomSpace(insets.bottom, spacing.md) }]}>
          <Button
            title="Review this plan"
            size="lg"
            style={styles.footerBtn}
            onPress={() => { setConsentChecked(false); setShowSignSheet(true); }}
          />
          <Button
            title="Decline"
            variant="ghost"
            size="sm"
            style={styles.footerBtnDecline}
            onPress={() => setConfirmDecision("decline")}
          />
        </View>
      ) : null}

      {/* Frame 4: Neo Financial Legal E-Signature Sheet Modal */}
      <Modal
        visible={showSignSheet}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowSignSheet(false)}
      >
        <View style={styles.modalOverlay}>
          <Pressable accessibilityRole="button" accessibilityLabel="Close" style={styles.modalBackdrop} onPress={() => setShowSignSheet(false)} />

          <View style={styles.sheetContainer}>
            <View style={styles.sheetGrabber} />

            {/* Header */}
            <View style={styles.sheetHeader}>
              <View style={styles.sheetHeaderText}>
                <ThemedText variant="headline" style={styles.sheetTitle}>
                  Confirm you have read this plan
                </ThemedText>
                <ThemedText variant="caption" style={styles.sheetSub}>
                  This is not consent to treatment
                </ThemedText>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close"
                onPress={() => setShowSignSheet(false)}
                style={styles.closeBtn}
              >
                <AppIcon name="close" size={16} color={colors.ink} />
              </Pressable>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.sheetScroll}
            >
              {/* Itemized Recap */}
              <Card elevation="flat" style={styles.sheetSummaryCard}>
                <View style={styles.summaryTopRow}>
                  <ThemedText variant="subhead" style={styles.summaryTitle}>
                    {plan.title}
                  </ThemedText>
                  <ThemedText variant="title" style={styles.summaryPrice}>
                    {formatGbp(totalCostPence)}
                  </ThemedText>
                </View>
                <ThemedText variant="caption" style={styles.muted}>
                  Prescribed by {prescribed}
                </ThemedText>

                <View style={styles.miniItemsDivider} />

                {items.map((it) => (
                  <View key={it.id} style={styles.miniItemRow}>
                    <ThemedText variant="caption" style={styles.miniItemText} numberOfLines={1}>
                      • {it.description}{it.toothNumber ? ` (${toothLabel(it.toothNumber)})` : ""}
                    </ThemedText>
                    <ThemedText variant="mono" style={styles.miniItemCost}>
                      {formatGbp(it.costPence || 0)}
                    </ThemedText>
                  </View>
                ))}
              </Card>

              {/* Payment plans: details live on the practice's finance page */}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Ask about payment plans"
                onPress={() => {
                  setShowSignSheet(false);
                  router.push("/(patient)/records/financing" as never);
                }}
                style={styles.modalFinancePill}
              >
                <AppIcon name="creditCard" size={14} color={colors.ink} />
                <ThemedText variant="caption" style={styles.modalFinanceText}>
                  Ask about payment plans
                </ThemedText>
              </Pressable>

              {/* GDC Legal Disclosure Card */}
              <Card elevation="flat" style={styles.consentCard}>
                <View style={styles.consentHeader}>
                  <AppIcon name="shieldCheck" size={16} color={colors.ink} />
                  <ThemedText variant="caption" style={styles.consentHeaderText}>
                    What this means
                  </ThemedText>
                </View>
                <ThemedText variant="caption" style={styles.consentBody}>
                  I have read this treatment plan and the estimated fees. I understand my dentist will explain the options, risks and alternatives, and ask for my consent, before any treatment starts.
                </ThemedText>

                {/* Consent checkbox */}
                <Pressable
                  accessibilityRole="checkbox"
                  accessibilityLabel="I have read this treatment plan"
                  accessibilityState={{ checked: consentChecked }}
                  onPress={() => {
                    safeHaptics.impactAsync("light").catch(() => {});
                    setConsentChecked(!consentChecked);
                  }}
                  style={styles.checkboxRow}
                >
                  <CheckboxMark checked={consentChecked} />
                  <ThemedText variant="caption" style={styles.checkboxLabel}>
                    I have read this treatment plan
                  </ThemedText>
                </Pressable>
              </Card>

            </ScrollView>

            {/* Authorize CTA */}
            <View style={styles.sheetFooter}>
              <Button
                title={signPlanMutation.isPending ? "Signing…" : consentChecked ? "Confirm" : "Tick the box to confirm"}
                variant="primary"
                size="lg"
                loading={signPlanMutation.isPending}
                disabled={!consentChecked}
                onPress={handleSignPlan}
              />
              <Button
                title="Cancel"
                variant="ghost"
                size="md"
                onPress={() => setShowSignSheet(false)}
              />
            </View>
          </View>
        </View>
      </Modal>

      {/* Decline confirm sheet */}
      {confirmDecision ? (
        <ConfirmSheet
          title="Decline this plan?"
          message="Your clinician will be notified. The plan stays in your records if you change your mind later."
          confirmLabel="Decline plan"
          cancelLabel="Review again"
          variant="destructive"
          onConfirm={handleDecline}
          onCancel={() => setConfirmDecision(null)}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 32, lineHeight: 38, letterSpacing: -0.8, fontWeight: "600", marginTop: 16, color: colors.label },
  summary: { fontSize: 16, lineHeight: 24, color: colors.secondaryLabel, marginTop: 8 },
  statusRow: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 12 },
  statusDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.warningFill },
  dotRead: { backgroundColor: colors.successFill },
  dotDeclined: { backgroundColor: colors.danger },
  statusText: { fontSize: 14, lineHeight: 20, fontWeight: "600", color: colors.label },
  loading: { gap: 12, marginTop: 16 },
  notice: { gap: 8, marginTop: 16, alignItems: "flex-start" },
  linkTarget: { minHeight: 44, justifyContent: "center", alignSelf: "flex-start" },
  link: { color: colors.ink, fontSize: 14, lineHeight: 20, fontWeight: "600", textDecorationLine: "underline" },
  confirmation: { marginTop: 24, padding: 16, gap: 12, borderRadius: 16, backgroundColor: colors.successSubtle },
  confirmationHeader: { flexDirection: "row", gap: 12, alignItems: "flex-start" },
  detailPair: { gap: 2 },
  detailLabel: { fontSize: 14, lineHeight: 20, color: colors.secondaryLabel },
  detailValue: { fontSize: 16, lineHeight: 22, color: colors.label },
  flex: { flex: 1, gap: 2 },
  rowTitle: { fontSize: 16, lineHeight: 22, fontWeight: "600", color: colors.label },
  sectionHeading: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", marginTop: 32, marginBottom: 4, borderBottomWidth: 1, borderBottomColor: colors.separator, paddingBottom: 10 },
  // Wise "Transfer details": a 14pt grey caption over the rule.
  sectionTitle: { fontSize: 14, lineHeight: 20, fontWeight: "500", color: colors.secondaryLabel },
  // Wise "Confirm and send" (Mobbin 5c0b1302): rows under one ruled heading, no rule
  // between rows; the total sits after a rule of its own
  itemRow: { flexDirection: "row", alignItems: "flex-start", gap: 16, paddingVertical: 12 },
  itemAmount: { fontSize: 16, lineHeight: 22, fontWeight: "600", color: colors.label },
  totalRow: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: 16, paddingVertical: 16, marginTop: 4, borderTopWidth: 1, borderTopColor: colors.separator },
  totalAmount: { fontSize: 22, lineHeight: 28, fontWeight: "600", color: colors.ink },
  financeRow: { flexDirection: "row", alignItems: "center", gap: 16, minHeight: 72, paddingVertical: 12 },
  rowIcon: { width: 48, height: 48, borderRadius: 24, borderWidth: 1, borderColor: "#D6D6D3", alignItems: "center", justifyContent: "center" },
  container: {
    backgroundColor: colors.background,
    flex: 1,
  },
  content: {
    paddingHorizontal: spacing.gutter,
    paddingBottom: spacing.xxl,
  },
  // One full-width pill with the quieter choice under it, on a hairline footer (Wise)
  footerBar: {
    backgroundColor: colors.background,
    gap: spacing.xxs,
    paddingHorizontal: spacing.gutter,
    paddingVertical: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.separator,
  },
  footerBtn: {
    alignSelf: "stretch",
  },
  footerBtnDecline: {
    alignSelf: "center",
  },
  muted: {
    color: colors.secondaryLabel,
  },
  modalOverlay: {
    backgroundColor: "rgba(0, 0, 0, 0.45)",
    flex: 1,
    justifyContent: "flex-end",
  },
  modalBackdrop: {
    flex: 1,
  },
  sheetContainer: {
    backgroundColor: colors.sheet,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    gap: spacing.sm,
    maxHeight: "88%",
    paddingBottom: 28,
    paddingHorizontal: spacing.gutter,
    paddingTop: spacing.xs,
  },
  sheetGrabber: {
    alignSelf: "center",
    backgroundColor: colors.separator,
    borderRadius: radius.xs,
    height: 4,
    marginBottom: spacing.xs,
    width: 36,
  },
  sheetHeader: {
    alignItems: "center",
    flexDirection: "row",
    gap: spacing.md,
    justifyContent: "space-between",
  },
  sheetHeaderText: {
    flex: 1,
  },
  sheetTitle: {
    color: colors.label,
    fontSize: 17,
    fontWeight: "700",
  },
  sheetSub: {
    color: colors.secondaryLabel,
    fontSize: 13,
  },
  closeBtn: {
    alignItems: "center",
    backgroundColor: colors.inkSubtle,
    borderRadius: radius.full,
    height: 40,
    justifyContent: "center",
    width: 40,
  },
  sheetScroll: {
    gap: spacing.sm,
    paddingVertical: spacing.xs,
  },
  sheetSummaryCard: {
    backgroundColor: colors.systemBackground,
    gap: 4,
    padding: spacing.sm,
  },
  summaryTopRow: {
    alignItems: "flex-start",
    flexDirection: "row",
    gap: spacing.md,
    justifyContent: "space-between",
  },
  summaryTitle: {
    // Takes the space left by the price, so a long plan name wraps instead
    // of pushing the total off the sheet.
    flex: 1,
    color: colors.label,
    fontSize: 14,
    fontWeight: "600",
  },
  summaryPrice: {
    color: colors.label,
    fontSize: 17,
    fontWeight: "700",
  },
  miniItemsDivider: {
    backgroundColor: colors.separator,
    height: 1,
    marginVertical: 4,
  },
  miniItemRow: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 2,
  },
  miniItemText: {
    color: colors.label,
    flex: 1,
    fontSize: 13,
  },
  miniItemCost: {
    color: colors.secondaryLabel,
    fontSize: 11,
  },
  modalFinancePill: {
    alignItems: "center",
    backgroundColor: colors.inkSubtle,
    borderRadius: radius.md,
    flexDirection: "row",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  modalFinanceText: {
    color: colors.ink,
    flex: 1,
    fontSize: 11,
    fontWeight: "600",
  },
  consentCard: {
    backgroundColor: colors.systemBackground,
    gap: 6,
    padding: spacing.sm,
  },
  consentHeader: {
    alignItems: "center",
    flexDirection: "row",
    gap: 6,
  },
  consentHeaderText: {
    color: colors.secondaryLabel,
    fontSize: 11,
    fontWeight: "700",
  },
  consentBody: {
    color: colors.label,
    fontSize: 13,
    lineHeight: 17,
  },
  checkboxRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: 8,
    marginTop: 4,
  },
  checkboxLabel: {
    color: colors.label,
    flex: 1,
    fontSize: 13,
  },
  sheetFooter: {
    gap: spacing.xs,
    paddingTop: spacing.xs,
  },
});
