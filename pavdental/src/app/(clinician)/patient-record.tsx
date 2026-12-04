import { formatGbp } from "@/lib/money";
import { useState, useCallback, useRef } from "react";
import { View, StyleSheet, ScrollView, ActivityIndicator, Pressable } from "react-native";
import { Alert } from "react-native";
import { useLocalSearchParams, useRouter, useFocusEffect } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQueryClient } from "@tanstack/react-query";
import { visitOutcomeCopy, recordVisitOutcome, failedPartsMessage, type VisitOutcome } from "@/features/clinician/visit-outcome";
import { ThemedText, Badge, Button, EmptyState, AppIcon, ListRow, IconTile, type AppIconName } from "@/components";
import { colors, spacing, radius, sizes } from "@/theme";
import {
  fetchPatientProfile,
  fetchOdontogram,
  fetchTreatmentPlans,
  fetchAppointmentNotes,
  completeAppointment,
  markAppointmentNoShow,
} from "@/features/records/records-api";
import { toLabel } from "@/lib/text";
import { reportCaughtError } from "@/lib/caught-errors";
import { fdiText } from "@/features/records/tooth-number";
import type { ApiToothRecord, ApiTreatmentPlan } from "@/features/api-contract.gen";

interface AppointmentNote {
  diagnosis?: string | null;
  notes?: string | null;
  treatmentPlan?: string | null;
}

export default function ClinicianPatientRecordScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{
    appointmentId?: string;
    patientId?: string;
    patientName?: string;
    chiefComplaint?: string;
    channel?: string;
  }>();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [, setProfile] = useState<unknown>(null);
  const [teeth, setTeeth] = useState<ApiToothRecord[]>([]);
  const [plans, setPlans] = useState<ApiTreatmentPlan[]>([]);
  const [notes, setNotes] = useState<AppointmentNote | null>(null);
  const [actionInProgress, setActionInProgress] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  // Parts of the record that did not load: shown as a warning, never as "empty".
  const [failed, setFailed] = useState<string[]>([]);
  const [outcome, setOutcome] = useState<VisitOutcome | null>(null);
  const queryClient = useQueryClient();
  const loadedOnce = useRef(false);

  const patientId = params.patientId || "";
  const appointmentId = params.appointmentId || "";
  const patientName = params.patientName || "Patient record";

  async function loadRecord() {
    if (!patientId) {
      setLoading(false);
      return;
    }
    // Coming back from an editor refreshes quietly; only the first load shows a spinner.
    if (!loadedOnce.current) setLoading(true);
    setError(null);
    const missed: string[] = [];
    const soft = <T,>(part: string, p: Promise<T>, fallback: T) =>
      p.catch((err) => {
        reportCaughtError(err, `patient-record ${part}`);
        missed.push(part);
        return fallback;
      });
    try {
      const [profData, odontData, planData, noteData] = await Promise.all([
        // A refused or failed profile load is shown as an error, not as an empty record.
        fetchPatientProfile(patientId),
        soft("dental chart", fetchOdontogram(patientId), [] as ApiToothRecord[]),
        soft("treatment plans", fetchTreatmentPlans(patientId), [] as ApiTreatmentPlan[]),
        appointmentId ? soft("examination notes", fetchAppointmentNotes(appointmentId), null) : null,
      ]);
      setProfile(profData);
      setTeeth(odontData || []);
      setPlans(planData || []);
      setNotes(noteData);
      setFailed(missed);
      loadedOnce.current = true;
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to load clinical record");
    } finally {
      setLoading(false);
    }
  }

  // On opening, and again each time the screen comes back into view, so notes,
  // chart and plans edited on the next screen show here straight away.
  useFocusEffect(
    useCallback(() => {
      loadRecord();
    }, [patientId, appointmentId]),
  );

  function confirmOutcome(kind: VisitOutcome) {
    if (!appointmentId || actionInProgress) return;
    const copy = visitOutcomeCopy(kind, params.patientName);
    Alert.alert(copy.title, copy.message, [
      { text: "Cancel", style: "cancel" },
      {
        text: copy.confirmLabel,
        style: kind === "no_show" ? "destructive" : "default",
        onPress: async () => {
          setActionInProgress(true);
          const result = await recordVisitOutcome(
            { complete: completeAppointment, noShow: markAppointmentNoShow },
            kind,
            appointmentId,
          );
          setActionInProgress(false);
          if (result.ok) {
            setOutcome(kind);
            setError(null);
            setStatusMessage(copy.doneMessage);
            // Today's schedule and the appointment lists show the new status.
            queryClient.invalidateQueries({ queryKey: ["my-appointments"] });
          } else {
            Alert.alert("Not saved", result.message);
          }
        },
      },
    ]);
  }

  const showOutcomeActions = !loading && !error && Boolean(appointmentId) && !outcome;
  const openEditor = (pathname: string) =>
    router.push({ pathname, params: { patientId, appointmentId, patientName } } as never);

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        {/* Header: the stack draws the round back button above this title. */}
        {/* Wise recipient profile: initials circle, centred name, details under it. */}
        <View style={styles.titleBlock}>
          <InitialsCircle name={patientName} />
          <ThemedText variant="largeTitle" accessibilityRole="header" style={styles.title}>
            {patientName}
          </ThemedText>
          {params.chiefComplaint ? (
            <ThemedText variant="body" style={[styles.lede, styles.centred]}>
              Reason for visit: {params.chiefComplaint}
            </ThemedText>
          ) : null}
          {params.channel ? (
            <Badge
              label={toLabel(params.channel)}
              variant={params.channel === "video" ? "info" : "default"}
            />
          ) : null}
        </View>

        {statusMessage ? (
          <View style={styles.panelRow}>
            <AppIcon name="checkCircle" size={20} color={colors.success} />
            <ThemedText variant="body" style={styles.statusText}>
              {statusMessage}
            </ThemedText>
          </View>
        ) : null}

        {loading ? (
          <View style={styles.loadingRow}>
            <ActivityIndicator color={colors.ink} size="small" />
            <ThemedText variant="body" style={styles.loadingText}>
              Loading patient clinical file…
            </ThemedText>
          </View>
        ) : error ? (
          <View style={styles.panel}>
            <ThemedText variant="headline" style={styles.errorTitle}>
              Record load error
            </ThemedText>
            <ThemedText variant="footnote" style={styles.errorBody}>
              {error}
            </ThemedText>
            <Button title="Retry" size="sm" variant="secondary" onPress={loadRecord} />
          </View>
        ) : (
          <>
            {failedPartsMessage(failed) ? (
              <View style={styles.panel}>
                <ThemedText variant="footnote" style={styles.errorBody}>
                  {failedPartsMessage(failed)}
                </ThemedText>
                <Button title="Try again" size="sm" variant="secondary" onPress={loadRecord} />
              </View>
            ) : null}

            {/* Consultation actions as Wise's round green buttons under the name ("Send money"). */}
            <View style={styles.actionRow} accessibilityLabel="Consultation actions">
              <RoundAction icon="tooth" label="Edit odontogram" onPress={() => openEditor("/(clinician)/odontogram-editor")} />
              <RoundAction icon="clipboard" label="Build treatment plan" onPress={() => openEditor("/(clinician)/treatment-plan-builder")} />
              <RoundAction icon="notes" label="Examination notes" onPress={() => openEditor("/(clinician)/appointment-notes")} />
            </View>

            {/* Examination Notes Summary */}
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <ThemedText variant="overline" accessibilityRole="header" style={styles.sectionHeading}>
                  Clinical examination notes
                </ThemedText>
                <Button
                  title="Edit notes"
                  size="sm"
                  variant="secondary"
                  onPress={() => openEditor("/(clinician)/appointment-notes")}
                />
              </View>
              {failed.includes("examination notes") ? (
                <ThemedText variant="footnote" style={styles.emptyNote}>
                  Notes could not be loaded.
                </ThemedText>
              ) : notes ? (
                <View>
                  {notes.diagnosis ? (
                    <View style={[styles.detailBlock, styles.detailDivider]}>
                      <ThemedText variant="footnote" style={styles.metaLabel}>
                        Diagnosis
                      </ThemedText>
                      <ThemedText variant="headline" style={styles.notesContent}>
                        {notes.diagnosis}
                      </ThemedText>
                    </View>
                  ) : null}
                  <View style={[styles.detailBlock, notes.treatmentPlan ? styles.detailDivider : null]}>
                    <ThemedText variant="body" style={styles.notesContent}>
                      {notes.notes}
                    </ThemedText>
                  </View>
                  {notes.treatmentPlan ? (
                    <View style={styles.detailBlock}>
                      <ThemedText variant="footnote" style={styles.metaLabel}>
                        PLAN:
                      </ThemedText>
                      <ThemedText variant="body" style={styles.notesContent}>
                        {notes.treatmentPlan}
                      </ThemedText>
                    </View>
                  ) : null}
                </View>
              ) : (
                <EmptyState
                  illustration="writing"
                  heading="No notes recorded yet"
                  body="Record examination findings, diagnosis, and treatment steps."
                  icon="notes"
                />
              )}
            </View>

            {/* Odontogram Overview */}
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <ThemedText variant="overline" accessibilityRole="header" style={styles.sectionHeading}>
                  Dental chart (odontogram)
                </ThemedText>
                <Button
                  title="Update chart"
                  size="sm"
                  variant="secondary"
                  onPress={() => openEditor("/(clinician)/odontogram-editor")}
                />
              </View>
              {failed.includes("dental chart") ? (
                <ThemedText variant="footnote" style={styles.emptyNote}>
                  The chart could not be loaded.
                </ThemedText>
              ) : teeth.length === 0 ? (
                <ThemedText variant="footnote" style={styles.emptyNote}>
                  All 32 teeth currently charted healthy or unrecorded. Tap 'Update Chart' to mark conditions.
                </ThemedText>
              ) : (
                <View style={styles.teethSummaryList}>
                  {teeth.map((t) => (
                    <View key={t.id || t.toothNumber} style={styles.toothChip}>
                      <ThemedText variant="footnote" style={styles.toothNum}>
                        {fdiText(t.toothNumber)}
                      </ThemedText>
                      <Badge
                        label={toLabel(t.condition)}
                        variant={
                          t.condition === "decay"
                            ? "danger"
                            : t.condition === "filled"
                            ? "info"
                            : t.condition === "missing"
                            ? "default"
                            : "success"
                        }
                      />
                    </View>
                  ))}
                </View>
              )}
            </View>

            {/* Treatment Plans */}
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <ThemedText variant="overline" accessibilityRole="header" style={styles.sectionHeading}>
                  Treatment Plans ({plans.length})
                </ThemedText>
                <Button
                  title="New plan"
                  size="sm"
                  variant="secondary"
                  onPress={() => openEditor("/(clinician)/treatment-plan-builder")}
                />
              </View>
              {failed.includes("treatment plans") ? (
                <ThemedText variant="footnote" style={styles.emptyNote}>
                  Plans could not be loaded.
                </ThemedText>
              ) : plans.length === 0 ? (
                <ThemedText variant="footnote" style={styles.emptyNote}>
                  No treatment plans created for this patient yet.
                </ThemedText>
              ) : (
                <View>
                  {plans.map((p) => (
                    <ListRow
                      key={p.id}
                      inset="flush"
                      title={p.title}
                      subtitle={`Total: ${formatGbp(p.totalCostPence)} · ${p.items?.length || 0} item(s)`}
                      left={<IconTile icon="clipboard" />}
                      right={
                        <Badge
                          label={toLabel(p.status)}
                          variant={p.status === "accepted" ? "success" : "default"}
                        />
                      }
                    />
                  ))}
                </View>
              )}
            </View>
          </>
        )}
      </ScrollView>

      {/* One primary action at the foot of the screen, the no-show as a quieter pill below it. */}
      {showOutcomeActions ? (
        <View style={[styles.footer, { paddingBottom: Math.max(spacing.md, insets.bottom) }]}>
          <Button
            title="Mark completed"
            size="lg"
            variant="primary"
            disabled={actionInProgress}
            onPress={() => confirmOutcome("complete")}
          />
          <Button
            title="Mark no-show"
            size="lg"
            variant="destructive"
            disabled={actionInProgress}
            onPress={() => confirmOutcome("no_show")}
          />
        </View>
      ) : null}
    </View>
  );
}

/** Wise profile circle: 64pt white disc, hairline outline, dark initials. */
function InitialsCircle({ name }: { name: string }) {
  const initials = name
    .replace(/\(.*?\)/g, "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");
  return (
    <View style={styles.initialsCircle} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <ThemedText variant="title" style={styles.initialsText}>
        {initials || "?"}
      </ThemedText>
    </View>
  );
}

/** Wise round action: a 56pt bright-green circle with the label under it. */
function RoundAction({ icon, label, onPress }: { icon: AppIconName; label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.roundAction, pressed && { opacity: 0.7 }]}
    >
      <View style={styles.roundCircle}>
        <AppIcon name={icon} size={24} color={colors.onAccent} />
      </View>
      <ThemedText variant="footnote" style={styles.roundLabel} numberOfLines={2}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  initialsCircle: {
    alignItems: "center",
    backgroundColor: colors.background,
    borderColor: colors.separator,
    borderRadius: radius.full,
    borderWidth: 1,
    height: 64,
    justifyContent: "center",
    width: 64,
  },
  initialsText: {
    color: colors.label,
  },
  actionRow: {
    flexDirection: "row",
    justifyContent: "center",
    gap: spacing.sm,
  },
  centred: {
    textAlign: "center",
  },
  // Shares the row on small phones instead of overflowing at 320pt.
  roundAction: {
    alignItems: "center",
    flex: 1,
    gap: spacing.xs,
    maxWidth: 112,
  },
  roundCircle: {
    alignItems: "center",
    backgroundColor: colors.accent,
    borderRadius: radius.full,
    height: 56,
    justifyContent: "center",
    width: 56,
  },
  roundLabel: {
    color: colors.ink,
    fontWeight: "700",
    textAlign: "center",
  },
  container: {
    backgroundColor: colors.background,
    flex: 1,
  },
  content: {
    gap: spacing.lg,
    paddingHorizontal: spacing.gutter,
    paddingVertical: spacing.md,
    paddingBottom: spacing.xxl,
  },
  detailBlock: {
    gap: spacing.xxs,
    paddingVertical: spacing.sm,
  },
  detailDivider: {
    borderBottomColor: colors.separator,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  emptyNote: {
    color: colors.secondaryLabel,
  },
  errorBody: {
    color: colors.secondaryLabel,
    textAlign: "center",
  },
  errorTitle: {
    color: colors.danger,
  },
  footer: {
    backgroundColor: colors.background,
    borderTopColor: colors.separator,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: spacing.xs,
    paddingHorizontal: spacing.gutter,
    paddingTop: spacing.sm,
  },
  lede: {
    color: colors.secondaryLabel,
    lineHeight: 24,
  },
  loadingRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: spacing.sm,
    justifyContent: "center",
    paddingVertical: spacing.xl,
  },
  loadingText: {
    color: colors.secondaryLabel,
  },
  metaLabel: {
    color: colors.secondaryLabel,
  },
  notesContent: {
    color: colors.label,
  },
  // A single grey panel for one notice (load failure).
  panel: {
    alignItems: "center",
    backgroundColor: colors.systemBackground,
    borderCurve: "continuous",
    borderRadius: radius.xl,
    gap: spacing.xs,
    padding: spacing.lg,
  },
  panelRow: {
    alignItems: "center",
    backgroundColor: colors.systemBackground,
    borderCurve: "continuous",
    borderRadius: radius.lg,
    flexDirection: "row",
    gap: spacing.sm,
    padding: spacing.md,
  },
  section: {
    gap: spacing.xs,
  },
  // Wise "Account details": grey caption over a hairline, a small grey pill for the edit.
  sectionHeader: {
    alignItems: "center",
    borderBottomColor: colors.separator,
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: "row",
    gap: spacing.xs,
    justifyContent: "space-between",
    minHeight: sizes.buttonSmall + spacing.sm,
    paddingBottom: spacing.xs,
  },
  sectionHeading: {
    color: colors.secondaryLabel,
    flexShrink: 1,
  },
  statusText: {
    color: colors.label,
    flex: 1,
    fontWeight: "600",
  },
  teethSummaryList: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.xs,
  },
  title: {
    color: colors.label,
    fontSize: 28,
    lineHeight: 34,
    textAlign: "center",
  },
  titleBlock: {
    alignItems: "center",
    gap: spacing.xs,
  },
  // Outlined chip, no fill: the badge carries the colour.
  toothChip: {
    alignItems: "center",
    borderColor: colors.separator,
    borderCurve: "continuous",
    borderRadius: radius.full,
    borderWidth: 1,
    flexDirection: "row",
    gap: spacing.xxs,
    paddingLeft: spacing.sm,
    paddingRight: spacing.xxs,
    paddingVertical: spacing.xxs,
  },
  toothNum: {
    color: colors.label,
    fontWeight: "600",
  },
});
