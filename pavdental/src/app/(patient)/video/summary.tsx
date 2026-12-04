import { View, StyleSheet, ScrollView, ActivityIndicator } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter, useLocalSearchParams } from "expo-router";
import { ThemedText, Card, Button, AppIcon, ListRow, IconTile } from "@/components";
import { colors, spacing, radius } from "@/theme";
import { useVideoSummary } from "@/features/video/use-video-queries";
import { isCompleted } from "@/lib/domain-enums";

const FOLLOW_UP_WORDS: Record<string, string> = {
  clinic: "A visit at the clinic.",
  van: "A visit from the van, at your home.",
  video: "Another video consultation.",
};

export default function VideoSummaryScreen() {
  const router = useRouter();
  const { appointmentId } = useLocalSearchParams<{ appointmentId?: string }>();
  const summaryQuery = useVideoSummary(appointmentId);

  const summaryData = summaryQuery.data;
  const loading = Boolean(appointmentId) && summaryQuery.isLoading;
  const loadFailed = summaryQuery.isError;
  const summary = summaryData?.summary;
  const hasNotesOrDiagnosis = !!(summary?.diagnosis || summary?.notes || summary?.treatmentPlan);

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.container}>
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.header}>
            {isCompleted(summaryData) ? (
              <View style={styles.checkBadge}>
                <AppIcon name="checkCircle" size={20} color={colors.success} />
                <ThemedText variant="headline">Completed</ThemedText>
              </View>
            ) : null}
            <ThemedText accessibilityRole="header" style={styles.title}>
              Consultation summary
            </ThemedText>
            <ThemedText variant="subhead" style={styles.subtitle}>
              {isCompleted(summaryData) ? "Your video consultation has ended." : "Your clinician will add a summary here after your consultation."}
            </ThemedText>
          </View>

          {/* Clinician recorded summary (MC-3) */}
          <Card style={styles.card}>
            <ThemedText accessibilityRole="header" style={styles.cardHeader}>
              Clinical summary
            </ThemedText>
            {loading ? (
              <ActivityIndicator color={colors.ink} />
            ) : loadFailed ? (
              <View style={styles.summaryDetails}>
                <ThemedText variant="body" style={styles.findingText}>
                  We couldn't load your summary. Check your connection and try again.
                </ThemedText>
                <Button title="Try again" variant="secondary" size="md" onPress={() => summaryQuery.refetch()} />
              </View>
            ) : hasNotesOrDiagnosis ? (
              <View style={styles.summaryDetails}>
                {summary?.diagnosis && (
                  <View style={styles.summaryBlock}>
                    <ThemedText variant="subhead" style={styles.blockTitle}>
                      Diagnosis
                    </ThemedText>
                    <ThemedText variant="body" style={styles.findingText}>
                      {summary.diagnosis}
                    </ThemedText>
                  </View>
                )}
                {summary?.notes && (
                  <View style={styles.summaryBlock}>
                    <ThemedText variant="subhead" style={styles.blockTitle}>
                      Clinician Notes
                    </ThemedText>
                    <ThemedText variant="body" style={styles.findingText}>
                      {summary.notes}
                    </ThemedText>
                  </View>
                )}
                {summary?.treatmentPlan && (
                  <View style={styles.summaryBlock}>
                    <ThemedText variant="subhead" style={styles.blockTitle}>
                      Treatment Plan
                    </ThemedText>
                    <ThemedText variant="body" style={styles.findingText}>
                      {summary.treatmentPlan}
                    </ThemedText>
                  </View>
                )}
                {summary?.followUpRecommended && summary.followUpRecommended !== "none" ? (
                  <View style={styles.summaryBlock}>
                    <ThemedText variant="subhead" style={styles.blockTitle}>
                      Follow-up advised
                    </ThemedText>
                    <ThemedText variant="body" style={styles.findingText}>
                      {FOLLOW_UP_WORDS[String(summary.followUpRecommended)] ?? "Your clinician advised a follow-up."}
                    </ThemedText>
                  </View>
                ) : null}
              </View>
            ) : (
              <ThemedText variant="body" style={styles.findingText}>
                Anything your clinician records from this consultation, including any prescription, will appear in your records.
              </ThemedText>
            )}
            {/* Follow-on actions as flat Wise rows, so the one pill on screen is the footer's. */}
            <ListRow
              inset="flush"
              title="View prescriptions"
              subtitle="Anything your clinician prescribed"
              left={<IconTile icon="pill" />}
              chevron
              onPress={() => router.push("/(patient)/records/prescriptions" as never)}
            />
          </Card>

          <Card style={styles.actionCard}>
            <ThemedText accessibilityRole="header" style={styles.actionTitle}>
              Need a follow-up visit?
            </ThemedText>
            <ThemedText variant="body" style={styles.actionBody}>
              If your clinician advised an in-person visit, you can book one here.
            </ThemedText>
            <View style={styles.ctaRow}>
              <ListRow
                inset="flush"
                title="Book van to my home"
                subtitle="A mobile dental van comes to you"
                left={<IconTile icon="truck" />}
                chevron
                onPress={() => router.replace("/(patient)/booking/service-catalog?channel=van" as never)}
              />
              <ListRow
                inset="flush"
                title="Book clinic visit"
                subtitle="See a dentist at the practice"
                left={<IconTile icon="mapPin" />}
                chevron
                onPress={() => router.replace("/(patient)/booking/service-catalog" as never)}
              />
            </View>
          </Card>
        </ScrollView>

        {/* Bottom Bar */}
        <View style={styles.footer}>
          <Button
            title="Return to home dashboard"
            size="lg"
            onPress={() => router.replace("/(patient)/(tabs)/home")}
          />
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  actionBody: {
    color: colors.secondaryLabel,
    lineHeight: 24,
  },
  actionCard: {
    gap: spacing.xs,
    backgroundColor: "transparent",
    borderRadius: 0,
    padding: 0,
  },
  actionTitle: {
    color: colors.label,
    fontSize: 22,
    lineHeight: 28,
    letterSpacing: -0.3,
    fontWeight: "600",
  },
  card: {
    gap: spacing.xs,
    backgroundColor: "transparent",
    borderRadius: 0,
    padding: 0,
  },
  cardHeader: {
    color: colors.label,
    fontSize: 22,
    lineHeight: 28,
    letterSpacing: -0.3,
    fontWeight: "600",
  },
  checkBadge: {
    alignItems: "center",
    flexDirection: "row",
    gap: spacing.xxs,
    alignSelf: "flex-start",
    backgroundColor: colors.successSubtle,
    borderRadius: radius.sm,
    marginBottom: spacing.xxs,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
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
  ctaRow: {
    flexDirection: "column",
  },
  findingText: {
    color: colors.secondaryLabel,
    lineHeight: 24,
  },
  summaryDetails: {
    gap: spacing.sm,
    marginVertical: spacing.xs,
  },
  summaryBlock: {
    backgroundColor: colors.systemBackground,
    borderRadius: radius.sm,
    gap: 4,
    padding: spacing.sm,
  },
  blockTitle: {
    color: colors.label,
    fontWeight: "600",
  },
  footer: {
    backgroundColor: colors.background,
    paddingHorizontal: spacing.gutter,
    paddingVertical: spacing.sm,
  },
  header: {
    gap: spacing.xxs,
    marginTop: spacing.sm,
  },
  safe: {
    backgroundColor: colors.background,
    flex: 1,
  },
  subtitle: {
    color: colors.secondaryLabel,
  },
  title: {
    color: colors.label,
    fontSize: 32,
    lineHeight: 38,
    letterSpacing: -0.8,
    fontWeight: "600",
  },
});

