import { useState, useEffect } from "react";
import { View, StyleSheet, ActivityIndicator } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter, useLocalSearchParams } from "expo-router";
import { ThemedText, Button, AppIcon, DetailRow, Illustration } from "@/components";
import { colors, spacing, radius } from "@/theme";
import { useShallow } from "zustand/react/shallow";
import { useBookingStore } from "@/features/booking/booking-store";
import { fetchAppointmentStatus } from "@/features/booking/booking-api";
import { watchConfirmation } from "@/features/booking/confirmation-watch";

export default function BookingConfirmedScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ appointmentId?: string }>();
  const { service, clinic, slot, resetDraft, channel } = useBookingStore(
    useShallow((s) => ({
      service: s.service,
      clinic: s.clinic,
      slot: s.slot,
      resetDraft: s.resetDraft,
      channel: s.channel,
    })),
  );
  const [isConfirmed, setIsConfirmed] = useState(false);
  const [isChecking, setIsChecking] = useState(true);
  const appointmentId = params.appointmentId;

  // Ask about this appointment only, every 2 seconds for up to 45, and stop
  // as soon as it is confirmed. Without an id there is nothing to check.
  useEffect(() => {
    return watchConfirmation(appointmentId, fetchAppointmentStatus, (outcome) => {
      setIsConfirmed(outcome === "confirmed");
      setIsChecking(false);
    });
  }, [appointmentId]);

  const handleFinish = () => {
    resetDraft();
    router.replace("/(patient)/(tabs)/appointments");
  };

  // A video consult starts with the triage questions, which the clinician
  // reads before letting the patient in.
  const isVideo = channel === "video";
  const startConsult = () => {
    if (!appointmentId) return;
    resetDraft();
    router.replace({ pathname: "/(patient)/video/intake" as never, params: { appointmentId } });
  };

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.container}>
        <View style={styles.centerBox}>
          {isConfirmed ? (
            // Wise "All done": the 3D art carries the screen, ~260pt and centred
            <Illustration name={isVideo ? "video" : "bookingConfirmed"} size={260} />
          ) : (
            <View style={[styles.checkCircle, styles.pendingCircle]}>
              <AppIcon
                name={isChecking ? "clock" : "alert"}
                size={44}
                color={isChecking ? colors.warning : colors.danger}
              />
            </View>
          )}

          <ThemedText accessibilityRole="header" style={styles.title}>
            {isChecking ? "Verifying payment..." : isConfirmed ? "Booking confirmed!" : "Payment verification timeout"}
          </ThemedText>
          <ThemedText style={styles.subtitle}>
            {isChecking 
              ? "Your booking is held while payment is verified. This usually takes a few seconds."
              : isConfirmed
              ? isVideo
                ? "Your video consult is booked. Answer the triage questions now so your clinician can read them first. We'll remind you before it starts."
                : "Your appointment is confirmed. We'll remind you before your visit."
              : "Payment verification is taking longer than expected. Your appointment may still be confirmed. Please check your appointments list."
            }
          </ThemedText>

          {isChecking && (
            <ActivityIndicator size="large" color={colors.ink} style={styles.spinner} />
          )}

          {/* Booking details: quiet label/value rows under a hairline, below the headline */}
          <View style={styles.summary}>
            <View style={styles.cardHeader}>
              <ThemedText variant="headline" style={styles.treatmentName}>
                {service?.name ?? "Your appointment"}
              </ThemedText>
              <View style={styles.statusPill}>
                <ThemedText variant="caption" style={styles.statusText}>
                  {isConfirmed ? "Confirmed" : "Processing"}
                </ThemedText>
              </View>
            </View>

            <DetailRow label="Date and time" value={slot ? `${slot.dateFormatted} at ${slot.displayTime}` : "See your appointments"} />
            <DetailRow label="Location" value={isVideo ? "Video consultation" : clinic?.name ?? "—"} />
          </View>
        </View>

        <View style={styles.actions}>
          {isConfirmed && isVideo && appointmentId ? (
            <Button title="Answer the triage questions" size="lg" arrow={true} onPress={startConsult} />
          ) : null}
          <Button
            title="View my appointments"
            size="lg"
            variant={isConfirmed && isVideo && appointmentId ? "secondary" : undefined}
            arrow={!(isConfirmed && isVideo)}
            onPress={handleFinish}
          />
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  actions: {
    gap: spacing.sm,
  },
  centerBox: {
    alignItems: "center",
    flex: 1,
    gap: spacing.sm,
    justifyContent: "center",
  },
  checkCircle: {
    alignItems: "center",
    borderRadius: radius.full,
    height: 112,
    justifyContent: "center",
    marginBottom: spacing.md,
    width: 112,
  },
  pendingCircle: {
    backgroundColor: colors.warningSubtle,
  },
  container: {
    backgroundColor: colors.background,
    flex: 1,
    justifyContent: "space-between",
    paddingBottom: spacing.md,
    paddingHorizontal: spacing.gutter,
    paddingTop: spacing.lg,
  },
  safe: {
    backgroundColor: colors.background,
    flex: 1,
  },
  spinner: {
    marginTop: spacing.md,
  },
  subtitle: {
    color: colors.secondaryLabel,
    fontSize: 16,
    lineHeight: 24,
    textAlign: "center",
  },
  summary: {
    borderTopColor: colors.separator,
    borderTopWidth: StyleSheet.hairlineWidth,
    marginTop: spacing.lg,
    paddingTop: spacing.md,
    width: "100%",
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: spacing.xxs,
  },
  treatmentName: {
    color: colors.label,
    fontWeight: "600",
    fontSize: 16,
    lineHeight: 22,
    flex: 1,
  },
  statusPill: {
    backgroundColor: colors.successSubtle,
    borderRadius: radius.full,
    paddingHorizontal: spacing.xs + 2,
    paddingVertical: 2,
  },
  statusText: {
    color: colors.success,
    fontWeight: "700",
    fontSize: 11,
  },
  // Wise's heavy success headline: bigger and tighter than a page title
  title: { color: colors.label, fontSize: 38, lineHeight: 44, letterSpacing: -1.2, fontWeight: "700", marginTop: spacing.sm, textAlign: "center" },
});
