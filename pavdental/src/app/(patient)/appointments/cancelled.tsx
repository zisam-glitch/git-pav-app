import { formatGbp } from "@/lib/money";
import { View, StyleSheet, ScrollView } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ThemedText, Card, Button, AppIcon, Illustration, bottomSpace } from "@/components";
import { colors, spacing, radius } from "@/theme";
import { useAppointment } from "@/features/hooks/use-dental-api";
import { REFUND_TIMING } from "@/features/booking/cancellation-policy";

// ─── Cancelled confirmation (Wise "You've cancelled your order", Mobbin f6794ffb) ─
// Confirms what happened, when the refund lands, and offers one-tap rebook.

export default function CancelledAppointmentScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { appointmentId, refundAmountPence, policyNotice } = useLocalSearchParams<{
    appointmentId?: string;
    refundAmountPence?: string;
    policyNotice?: string;
  }>();
  const { data: apiBooking } = useAppointment(appointmentId);

  const booking = apiBooking as { service?: { name?: string } } | null | undefined;
  const serviceName = booking?.service?.name || "Your appointment";
  // What the server actually refunded, not the service's list deposit.
  const refundPence = Number(refundAmountPence) || 0;

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <ScrollView contentContainerStyle={styles.content}>
        {/* Wise success-white: big art in the upper third (not centred), heavy headline, lede */}
        <View style={styles.hero}>
          <Illustration name="cancelled" size={260} />
          <ThemedText accessibilityRole="header" style={styles.title}>
            Appointment cancelled
          </ThemedText>
          <ThemedText style={styles.subtitle}>
            {serviceName} has been cancelled and the slot released.
          </ThemedText>
        </View>

        {refundPence > 0 ? (
          <Card style={styles.refundCard}>
            <View style={styles.refundRow}>
              <AppIcon name="creditCard" size={16} color={colors.ink} />
              <ThemedText style={styles.refundTitle}>
                Refund on its way
              </ThemedText>
            </View>
            <ThemedText style={styles.muted}>
              {formatGbp(refundPence)} is being refunded to your card. {REFUND_TIMING}
            </ThemedText>
          </Card>
        ) : policyNotice ? (
          <Card style={styles.refundCard}>
            <ThemedText style={styles.muted}>
              {policyNotice}
            </ThemedText>
          </Card>
        ) : null}
      </ScrollView>

      {/* One full-width pill at the bottom, link below (Wise "Got it") */}
      <View style={[styles.footer, { paddingBottom: bottomSpace(insets.bottom, spacing.md) }]}>
        <Button
          title="Book this again"
          size="lg"
          onPress={() => router.push("/(patient)/booking/service-catalog" as never)}
        />
        <Button
          title="Back to my bookings"
          variant="ghost"
          size="sm"
          onPress={() => router.replace("/(patient)/(tabs)/appointments" as never)}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.background,
    flex: 1,
  },
  content: {
    flexGrow: 1,
    gap: spacing.lg,
    paddingHorizontal: spacing.gutter,
    paddingTop: 72,
    paddingBottom: spacing.lg,
  },
  footer: {
    gap: spacing.xs,
    paddingHorizontal: spacing.gutter,
    paddingTop: spacing.sm,
  },
  hero: {
    alignItems: "center",
    gap: spacing.sm,
  },
  muted: { color: colors.secondaryLabel, fontSize: 14, lineHeight: 20 },
  refundCard: {
    backgroundColor: colors.systemBackground,
    borderRadius: radius.lg,
    gap: spacing.xxs,
    padding: spacing.md,
  },
  refundRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: spacing.xs,
  },
  refundTitle: { color: colors.label, fontSize: 16, lineHeight: 22, fontWeight: "600" },
  subtitle: { color: colors.secondaryLabel, fontSize: 16, lineHeight: 24, textAlign: "center" },
  title: { color: colors.label, fontSize: 34, lineHeight: 40, letterSpacing: -1, fontWeight: "700", marginTop: spacing.sm, textAlign: "center" },
});
