import { useState } from "react";
import { isActiveAppointment, isCancelled as isCancelledStatus, isVideoChannel } from "@/lib/domain-enums";
import { View, StyleSheet, ScrollView, Pressable, Linking } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  ThemedText,
  Card,
  Badge,
  Button,
  AppIcon,
  DetailRow,
  ConfirmSheet,
  Toast,
  EmptyState,
  FlowHeader,
  FormLoading,
  ListRow,
  IconTile,
  type AppIconName,
} from "@/components";
import { PRACTICE_CONFIG } from "@/config/practice";
import { appointmentClinician, appointmentLocation } from "@/features/booking/appointment-labels";
import { colors, spacing, radius } from "@/theme";
import { useAppointment, useCancelAppointmentMutation } from "@/features/hooks/use-dental-api";
import {
  balanceLabel,
  canCheckIn,
  clinicAddressLine,
  directionsUrl,
  priceLabel,
  visitFor,
} from "@/features/booking/appointment-detail";
import { toLabel } from "@/lib/text";
import { appointmentBadge, depositPaidLabel } from "@/features/booking/appointment-status";
import { cancellationSheetMessage } from "@/features/booking/policies";
import { TOO_LATE_MESSAGE, rescheduleState } from "@/features/booking/reschedule";
import { ukDateLabel, ukTime } from "@/features/booking/uk-time";
import type { AppointmentDetail } from "@/features/booking/booking-types";
import { WAITING_ROOM_OPENS_MINUTES, waitingRoomOpen } from "@/features/video/waiting-room-window";

const CHANNEL_ICON: Record<string, AppIconName> = { video: "video", van: "truck", clinic: "mapPin" };

// ─── Appointment detail — full context + lifecycle actions ────────────────────
// Reference pattern: Mobbin Zocdoc appointment detail (map, cancel)
// plus MyChart pre-visit check-in entry and post-visit rating.

export default function AppointmentDetailScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: apiBooking, isLoading, isError, refetch } = useAppointment(id);
  const cancelMutation = useCancelAppointmentMutation();

  const [confirmCancel, setConfirmCancel] = useState(false);
  const [toast, setToast] = useState<{ message: string; tone: "success" | "error" } | null>(null);

  const booking: AppointmentDetail | undefined = apiBooking ?? undefined;
  // Once the answers are in, the button stops asking for them again (V36).
  const triageAnswered = Boolean(
    (booking?.triageData as { submittedAt?: string } | null | undefined)?.submittedAt
  );

  // Every state keeps the back circle, so no screen is a dead end.
  const frame = (body: React.ReactNode) => (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.headerWrap}>
        <FlowHeader insetHandled />
        <ThemedText accessibilityRole="header" style={styles.title}>Appointment details</ThemedText>
      </View>
      {body}
    </View>
  );

  if (isLoading) {
    return frame(<View style={styles.content}><FormLoading label="Loading your appointment" /></View>);
  }

  if (isError && !booking) {
    return frame(
      <EmptyState
        illustration="notFound"
        heading="We couldn't load this appointment"
        body="Check your connection and try again. Your booking has not changed."
        actionLabel="Try again"
        onAction={() => refetch()}
        icon="calendar"
      />
    );
  }

  if (!booking) {
    return frame(
      <EmptyState
        illustration="notFound"
        heading="Appointment not found"
        body="This booking may have been removed or belongs to another account."
        actionLabel="Back to bookings"
        onAction={() => router.back()}
        icon="calendar"
      />
    );
  }

  const start = new Date(booking.startTimeUtc);
  const dateLine = ukDateLabel(start, { weekday: "long", day: "numeric", month: "long" });
  const timeLine = `${ukTime(start)} UK time`;
  const locationName = appointmentLocation(booking);
  const clinicianName = appointmentClinician(booking);

  const isPast = start.getTime() < Date.now();
  const isCancelled = isCancelledStatus(booking);
  // A booked video consult is joined from here until its slot ends: answer the
  // triage questions, then wait for the clinician to let the patient in.
  const end = new Date(booking.endTimeUtc ?? booking.startTimeUtc);
  const badge = appointmentBadge(booking);
  // Moving a booking is offered only when it can work: a paid clinic or video
  // visit with 48 hours' notice or more. The server checks again.
  const rescheduleOffer = rescheduleState(booking);
  const canJoinVideo =
    isVideoChannel(booking.channel) &&
    isActiveAppointment(booking) &&
    end.getTime() > Date.now();

  const doCancel = () => {
    setConfirmCancel(false);
    cancelMutation.mutate(booking.id, {
      onSuccess: (result) => {
        setToast({ message: "Appointment cancelled", tone: "success" });
        router.replace({
          pathname: "/(patient)/appointments/cancelled" as never,
          params: {
            appointmentId: booking.id,
            refundAmountPence: String(result.refundAmountPence ?? 0),
            policyNotice: result.policyNotice ?? "",
          },
        });
      },
      onError: (err: Error) =>
        setToast({ message: err.message || "Could not cancel the appointment", tone: "error" }),
    });
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {toast ? <Toast message={toast.message} tone={toast.tone} onDismiss={() => setToast(null)} /> : null}

      <View style={styles.headerWrap}>
        <FlowHeader insetHandled />
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* Wise transaction detail hero (Mobbin 59943f29): outlined 64pt circle,
            the status under it, then the visit name large and centred. */}
        <View style={styles.hero}>
          <View style={styles.heroIcon}>
            <AppIcon name={CHANNEL_ICON[booking.channel] ?? "calendar"} size={28} color={colors.ink} />
          </View>
          <View style={styles.heroBadge}>
            <Badge label={badge.label} variant={badge.variant} />
          </View>
          <ThemedText accessibilityRole="header" style={styles.serviceTitle}>{booking.service?.name || "Dental Treatment"}</ThemedText>
          <ThemedText style={styles.heroLine}>{dateLine} · {ukTime(start)}</ThemedText>
        </View>

        {/* Visit summary: Wise review-details rows */}
        <View style={styles.summary}>
          <ThemedText accessibilityRole="header" style={styles.sectionTitle}>Visit summary</ThemedText>
          <DetailRow label="Visit type" value={toLabel(booking.channel)} />
          <DetailRow label="Date" value={dateLine} />
          <DetailRow label="Time" value={timeLine} />
          <DetailRow label="Clinician" value={clinicianName} />
          <DetailRow label="For" value={visitFor(booking)} />
          <DetailRow label="Location" value={clinicAddressLine(booking.clinic) ?? locationName} />
          {priceLabel(booking.totalPricePence) ? (
            <DetailRow label="Price" value={priceLabel(booking.totalPricePence) as string} />
          ) : null}
          {booking.accessDetails?.checkedIn ? <DetailRow label="Check-in" value="You're checked in" /> : null}
          <DetailRow label="Deposit paid" value={depositPaidLabel(booking.depositPaidPence)} />
          {balanceLabel(booking) ? (
            <DetailRow label="Balance to pay at your visit" value={balanceLabel(booking) as string} />
          ) : null}
        </View>

        {/* Visit actions: Wise flat rows (outlined circle, title, chevron) */}
        {!isCancelled && !isPast ? (
          <View style={styles.actionRows}>
            {directionsUrl(booking.clinic) ? (
              <ListRow
                inset="flush"
                title="Get directions"
                left={<IconTile icon="navigation" />}
                chevron
                onPress={() => Linking.openURL(directionsUrl(booking.clinic) as string).catch(() => {})}
              />
            ) : null}
            <ListRow
              inset="flush"
              title="Call the practice"
              left={<IconTile icon="phone" />}
              chevron
              onPress={() => Linking.openURL(PRACTICE_CONFIG.telUrl).catch(() => {})}
            />
            {rescheduleOffer === "allowed" ? (
              <ListRow
                inset="flush"
                title="Reschedule"
                left={<IconTile icon="calendar" />}
                chevron
                onPress={() =>
                  router.push({ pathname: "/(patient)/appointments/reschedule" as never, params: { appointmentId: booking.id } })
                }
              />
            ) : null}
          </View>
        ) : null}

        {canJoinVideo ? (
          <Card elevation="flat" style={styles.videoCard}>
            <ThemedText style={styles.videoTitle}>Your video consult</ThemedText>
            <ThemedText style={styles.videoText}>
              {triageAnswered
                ? "Your triage answers have been sent. You can change them until your clinician lets you in."
                : "Answer the triage questions first so your clinician can read them, then wait in the waiting room until they let you in."}
            </ThemedText>
            <View style={styles.videoActions}>
              <Button
                title={triageAnswered ? "Change your triage answers" : "Answer the triage questions"}
                variant={triageAnswered ? "secondary" : "primary"}
                size="md"
                onPress={() =>
                  router.push({ pathname: "/(patient)/video/intake" as never, params: { appointmentId: booking.id } })
                }
              />
              {waitingRoomOpen(booking) ? (
                <Button
                  title="Go to the waiting room"
                  variant="secondary"
                  size="md"
                  onPress={() =>
                    router.push({ pathname: "/(patient)/video/device-check" as never, params: { appointmentId: booking.id } })
                  }
                />
              ) : (
                <ThemedText style={styles.videoText}>
                  The waiting room opens {WAITING_ROOM_OPENS_MINUTES} minutes before your visit.
                </ThemedText>
              )}
              <Button
                title="Message your dentist"
                variant="ghost"
                size="md"
                onPress={() =>
                  router.push({ pathname: "/(patient)/video/message" as never, params: { appointmentId: booking.id } })
                }
              />
            </View>
          </Card>
        ) : null}

        {/* Pre-visit check-in (Mobbin checklist entry) */}
        {canCheckIn(booking) ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Check in for your visit"
            onPress={() =>
              router.push({ pathname: "/(patient)/check-in" as never, params: { appointmentId: booking.id } })
            }
            style={({ pressed }) => [{ opacity: pressed ? 0.85 : 1 }]}
          >
            <Card elevation="flat" style={styles.checkInCard}>
              <View style={styles.checkInIcon}>
                <AppIcon name="clipboard" size={20} color={colors.alwaysWhite} />
              </View>
              <View style={styles.checkInInfo}>
                <ThemedText style={styles.checkInTitle}>
                  Check in for your visit
                </ThemedText>
                <ThemedText style={styles.checkInText}>
                  Let the practice know you're on your way. It takes one tap.
                </ThemedText>
              </View>
              <AppIcon name="chevronRight" size={16} color={colors.alwaysWhite} />
            </Card>
          </Pressable>
        ) : null}

        {rescheduleOffer === "too_late" ? (
          <ThemedText variant="caption" style={styles.rescheduleNote}>
            {TOO_LATE_MESSAGE}
          </ThemedText>
        ) : null}
      </ScrollView>

      {/* Lifecycle actions */}
      <View style={[styles.footerBar, { paddingBottom: Math.max(spacing.md, insets.bottom) }]}>
        {isCancelled ? (
          <Button
            title="Book this again"
            size="lg"
            arrow={true}
            style={styles.footerBtn}
            onPress={() => router.push("/(patient)/booking/service-catalog" as never)}
          />
        ) : isPast ? (
          <Button
            title="Rebook treatment"
            size="lg"
            arrow={true}
            style={styles.footerBtn}
            onPress={() => router.push("/(patient)/booking/service-catalog" as never)}
          />
        ) : (
          <Button
            testID="appointment-cancel"
            title="Cancel"
            variant="destructive"
            size="lg"
            style={styles.footerBtn}
            loading={cancelMutation.isPending}
            onPress={() => setConfirmCancel(true)}
          />
        )}
      </View>

      {confirmCancel ? (
        <ConfirmSheet
          title="Cancel this appointment?"
          message={cancellationSheetMessage()}
          confirmLabel="Cancel appointment"
          cancelLabel="Keep booking"
          variant="destructive"
          onConfirm={doCancel}
          onCancel={() => setConfirmCancel(false)}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  // Wise review rows: flush to the gutter, no card, 72pt each
  actionRows: { marginTop: spacing.xs },
  videoActions: {
    gap: spacing.xs,
    marginTop: spacing.sm,
  },
  videoCard: {
    backgroundColor: colors.systemBackground,
    borderRadius: radius.lg,
    gap: spacing.xxs,
    padding: spacing.md,
  },
  // Dark text on the pale panel; the old white-on-pale caption could not be read.
  videoTitle: { fontSize: 16, lineHeight: 22, fontWeight: "600", color: colors.label },
  videoText: { fontSize: 14, lineHeight: 20, color: colors.secondaryLabel },
  checkInCard: {
    alignItems: "center",
    backgroundColor: colors.ink,
    borderRadius: radius.lg,
    flexDirection: "row",
    gap: spacing.sm,
    padding: spacing.md + 2,
  },
  checkInIcon: {
    alignItems: "center",
    backgroundColor: "rgba(255, 255, 255, 0.15)",
    borderRadius: radius.full,
    height: 44,
    justifyContent: "center",
    width: 44,
  },
  checkInInfo: {
    flex: 1,
    gap: 2,
  },
  checkInTitle: { fontSize: 16, lineHeight: 22, fontWeight: "700", color: colors.alwaysWhite },
  checkInText: { fontSize: 14, lineHeight: 20, color: colors.alwaysWhite, opacity: 0.8 },
  container: {
    backgroundColor: colors.background,
    flex: 1,
  },
  content: {
    gap: spacing.md,
    paddingHorizontal: spacing.gutter,
    paddingVertical: spacing.md,
    paddingBottom: spacing.xxl,
  },
  footerBar: {
    backgroundColor: colors.background,
    flexDirection: "row",
    gap: spacing.sm,
    paddingHorizontal: spacing.gutter,
    paddingVertical: spacing.sm,
  },
  footerBtn: {
    flex: 1,
  },
  headerWrap: { paddingHorizontal: spacing.gutter },
  hero: { alignItems: "center", gap: spacing.xs, paddingTop: spacing.xs, paddingBottom: spacing.sm },
  heroIcon: { width: 64, height: 64, borderRadius: 32, borderWidth: 1, borderColor: colors.separator, alignItems: "center", justifyContent: "center", marginBottom: spacing.xxs },
  // Badge pins itself to flex-start, so centre it along a row.
  heroBadge: { alignSelf: "stretch", flexDirection: "row", justifyContent: "center" },
  heroLine: { color: colors.secondaryLabel, fontSize: 16, lineHeight: 24, textAlign: "center" },
  rescheduleNote: {
    color: colors.secondaryLabel,
    fontSize: 14,
    lineHeight: 20,
  },
  sectionTitle: { fontSize: 22, lineHeight: 28, letterSpacing: -0.3, fontWeight: "600", color: colors.label, marginBottom: spacing.xxs },
  serviceTitle: { color: colors.label, fontSize: 28, lineHeight: 34, letterSpacing: -0.6, fontWeight: "600", textAlign: "center" },
  summary: { gap: 0, marginTop: spacing.sm },
  title: { fontSize: 32, lineHeight: 38, letterSpacing: -0.8, fontWeight: "600", color: colors.label, marginTop: 16 },
});
