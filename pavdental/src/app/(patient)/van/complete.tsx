import { View, StyleSheet, ScrollView } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter, useLocalSearchParams } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { ThemedText, Card, Button, AppIcon, Illustration } from "@/components";
import { colors, spacing } from "@/theme";
import { fetchVanRequest, fetchActiveVanRequest } from "@/features/van/van-api";
import { formatGbp } from "@/lib/money";

export default function VanCompleteScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ requestId?: string }>();

  const { data: request } = useQuery({
    queryKey: ["van-request-complete", params.requestId],
    queryFn: () =>
      params.requestId
        ? fetchVanRequest(params.requestId)
        : fetchActiveVanRequest(),
  });

  const serviceName = request?.service?.name || "Van visit";
  const priceLabel =
    request?.service?.pricePence != null
      ? formatGbp(request.service.pricePence)
      : null;

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.container}>
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.centerHeader}>
            {/* Wise success: a large illustration in the top half, then a big centred headline. */}
            <Illustration name="vanComplete" size={260} style={styles.art} />
            <ThemedText variant="largeTitle" accessibilityRole="header" style={styles.title}>
              Van visit complete!
            </ThemedText>
            <ThemedText style={styles.subtitle}>
              Thank you for choosing Pav Dental. Your van visit has finished.
            </ThemedText>
          </View>

          {/* What the visit was booked for. What was actually done is in the clinician's notes. */}
          <Card style={styles.card}>
            <ThemedText accessibilityRole="header" style={styles.cardTitle}>
              Your visit
            </ThemedText>
            <View style={styles.treatmentRow}>
              <AppIcon name="check" size={15} color={colors.success} />
              <ThemedText variant="body" style={styles.treatmentName}>
                {serviceName}
              </ThemedText>
              {priceLabel ? (
                <ThemedText variant="caption" style={styles.okTag}>
                  {priceLabel}
                </ThemedText>
              ) : null}
            </View>
          </Card>

          <Card style={styles.card}>
            <ThemedText accessibilityRole="header" style={styles.cardTitle}>
              Post-care & records
            </ThemedText>
            <ThemedText variant="footnote" style={styles.sub}>
              Your clinician's notes from today will appear in your Records tab once they've been written up.
            </ThemedText>
          </Card>
        </ScrollView>

        {/* Footer */}
        <View style={styles.footer}>
          <Button
            title="View updated dental records"
            size="lg"
            onPress={() => router.replace("/(patient)/(tabs)/records")}
          />
          <Button
            title="Back to home"
            variant="ghost"
            size="md"
            onPress={() => router.replace("/(patient)/(tabs)/home")}
          />
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.xs,
    backgroundColor: "transparent",
    borderRadius: 0,
    padding: 0,
  },
  // Quiet group label over a hairline, so the art and headline lead (Wise "All done")
  cardTitle: {
    borderBottomColor: colors.separator,
    borderBottomWidth: StyleSheet.hairlineWidth,
    marginBottom: spacing.xxs,
    paddingBottom: spacing.xs,
    color: colors.label,
    fontSize: 16,
    lineHeight: 22,
    fontWeight: "600",
  },
  art: {
    marginBottom: spacing.md,
  },
  centerHeader: {
    alignItems: "center",
    gap: spacing.xs,
    marginTop: spacing.lg,
  },
  container: {
    flex: 1,
    justifyContent: "space-between",
  },
  content: {
    gap: spacing.lg,
    paddingHorizontal: spacing.gutter,
    paddingVertical: spacing.md,
    paddingBottom: spacing.xxl,
  },
  footer: {
    backgroundColor: colors.background,
    gap: spacing.xs,
    paddingHorizontal: spacing.gutter,
    paddingVertical: spacing.sm,
  },
  okTag: {
    color: colors.success,
    fontWeight: "700",
  },
  safe: {
    backgroundColor: colors.background,
    flex: 1,
  },
  sub: {
    color: colors.secondaryLabel,
  },
  subtitle: {
    color: colors.secondaryLabel,
    fontSize: 16,
    lineHeight: 24,
    paddingHorizontal: spacing.gutter,
    textAlign: "center",
  },
  // Wise's heavy success headline: bigger and tighter than a page title, centred.
  title: {
    color: colors.label,
    fontSize: 38,
    fontWeight: "700",
    letterSpacing: -1.2,
    lineHeight: 44,
    textAlign: "center",
  },
  treatmentRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: spacing.xs,
    paddingVertical: 2,
  },
  treatmentName: {
    flex: 1,
  },
});

