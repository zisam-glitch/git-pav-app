import { useState, useEffect, useRef } from "react";
import { View, StyleSheet, ScrollView, TextInput, ActivityIndicator, Alert } from "react-native";
import { useQueryClient } from "@tanstack/react-query";
import { visitOutcomeCopy, recordVisitOutcome, type VisitOutcome } from "@/features/clinician/visit-outcome";
import { useLocalSearchParams, useRouter } from "expo-router";
import { ThemedText, Button, AppIcon, ErrorState } from "@/components";
import { colors, spacing, radius, sizes } from "@/theme";
import { reportCaughtError } from "@/lib/caught-errors";
import {
  fetchAppointmentNotes,
  saveAppointmentNotes,
  completeAppointment,
  markAppointmentNoShow,
} from "@/features/records/records-api";

export default function AppointmentNotesScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    appointmentId: string;
    patientId?: string;
    patientName?: string;
  }>();

  const appointmentId = params.appointmentId || "";
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const [notes, setNotes] = useState("");
  const [diagnosis, setDiagnosis] = useState("");
  const [treatmentPlan, setTreatmentPlan] = useState("");
  // If the saved notes could not be read, the form must not be saved: it would
  // replace notes the clinician never saw.
  const [loadFailed, setLoadFailed] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [finished, setFinished] = useState(false);
  const queryClient = useQueryClient();
  const leaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (leaveTimer.current) clearTimeout(leaveTimer.current); }, []);

  useEffect(() => {
    async function load() {
      if (!appointmentId) {
        setLoading(false);
        return;
      }
      setLoading(true);
      setError(null);
      setLoadFailed(false);
      try {
        const data = await fetchAppointmentNotes(appointmentId);
        if (data) {
          setNotes(data.notes || "");
          setDiagnosis(data.diagnosis || "");
          setTreatmentPlan(data.treatmentPlan || "");
        }
      } catch (err) {
        // "No note yet" comes back as an empty answer, not an error, so this is a real failure.
        reportCaughtError(err, "appointment-notes load");
        setLoadFailed(true);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [appointmentId, reloadKey]);

  async function handleSaveNotes() {
    if (!appointmentId || !notes.trim()) return;
    setSaving(true);
    setError(null);
    setSuccessMessage(null);
    try {
      await saveAppointmentNotes(appointmentId, {
        notes: notes.trim(),
        diagnosis: diagnosis.trim() || undefined,
        treatmentPlan: treatmentPlan.trim() || undefined,
      });
      setSuccessMessage("Clinical notes saved successfully.");
    } catch (err: any) {
      setError(err?.message || "Failed to save clinical notes");
    } finally {
      setSaving(false);
    }
  }

  function confirmOutcome(kind: VisitOutcome) {
    if (!appointmentId || saving || finished) return;
    const copy = visitOutcomeCopy(kind, params.patientName);
    Alert.alert(copy.title, copy.message, [
      { text: "Cancel", style: "cancel" },
      {
        text: copy.confirmLabel,
        style: kind === "no_show" ? "destructive" : "default",
        onPress: async () => {
          setSaving(true);
          setError(null);
          try {
            if (kind === "complete" && notes.trim()) {
              await saveAppointmentNotes(appointmentId, {
                notes: notes.trim(),
                diagnosis: diagnosis.trim() || undefined,
                treatmentPlan: treatmentPlan.trim() || undefined,
              });
            }
          } catch (err: any) {
            setSaving(false);
            setError(err?.message || "Couldn't save the notes, so the visit was not closed.");
            return;
          }
          const result = await recordVisitOutcome(
            { complete: completeAppointment, noShow: markAppointmentNoShow },
            kind,
            appointmentId,
          );
          setSaving(false);
          if (result.ok) {
            setFinished(true);
            setSuccessMessage(copy.doneMessage);
            queryClient.invalidateQueries({ queryKey: ["my-appointments"] });
            leaveTimer.current = setTimeout(() => router.back(), 1000);
          } else {
            setError(result.message);
          }
        },
      },
    ]);
  }

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {/* Header: the stack draws the round back button above this title. */}
        <View style={styles.headerBlock}>
          <ThemedText variant="largeTitle" accessibilityRole="header" style={styles.title}>
            Clinical examination notes
          </ThemedText>
          {params.patientName ? (
            <ThemedText variant="body" style={styles.lede}>
              Patient: {params.patientName}
            </ThemedText>
          ) : null}
        </View>

        {successMessage ? (
          <View style={styles.panelRow}>
            <AppIcon name="checkCircle" size={20} color={colors.success} />
            <ThemedText variant="body" style={styles.successText}>
              {successMessage}
            </ThemedText>
          </View>
        ) : null}

        {error ? (
          <View style={[styles.panelRow, styles.errorPanel]}>
            <AppIcon name="alert" size={20} color={colors.danger} />
            <ThemedText variant="footnote" style={styles.errorText}>
              {error}
            </ThemedText>
          </View>
        ) : null}

        {!appointmentId ? (
          <ErrorState illustration="notFound" message="Open examination notes from a patient's appointment. There is no patient selected." />
        ) : loading ? (
          <View style={styles.loadingRow}>
            <ActivityIndicator color={colors.ink} size="small" />
            <ThemedText variant="body" style={styles.loadingText}>
              Loading examination notes…
            </ThemedText>
          </View>
        ) : loadFailed ? (
          <ErrorState message="We couldn't load the saved notes, so they can't be edited safely. Check the connection and try again." onRetry={() => setReloadKey((k) => k + 1)} />
        ) : (
          <>
            <View style={styles.field}>
              <ThemedText variant="fieldLabel" style={styles.label}>
                Clinical examination findings & notes *
              </ThemedText>
              <TextInput
                style={[styles.textInput, styles.notesInput]}
                multiline
                placeholder="Record findings: soft tissues, BPE scores, dental condition, oral hygiene..."
                placeholderTextColor={colors.tertiaryLabel}
                value={notes}
                onChangeText={setNotes}
              />
            </View>

            <View style={styles.field}>
              <ThemedText variant="fieldLabel" style={styles.label}>
                Diagnosis (optional)
              </ThemedText>
              <TextInput
                style={styles.textInput}
                placeholder="e.g. Chronic generalized periodontitis stage 2"
                placeholderTextColor={colors.tertiaryLabel}
                value={diagnosis}
                onChangeText={setDiagnosis}
              />
            </View>

            <View style={styles.field}>
              <ThemedText variant="fieldLabel" style={styles.label}>
                Treatment plan & recall (optional)
              </ThemedText>
              <TextInput
                style={[styles.textInput, styles.planInput]}
                multiline
                placeholder="e.g. Scaling & root surface debridement. Review in 3 months."
                placeholderTextColor={colors.tertiaryLabel}
                value={treatmentPlan}
                onChangeText={setTreatmentPlan}
              />
            </View>

            {/* Wise form foot: one green pill, then an outlined pill, then a plain text action. */}
            <View style={styles.buttonStack}>
              <Button
                title={saving ? "Saving…" : "Save notes"}
                size="lg"
                variant="primary"
                loading={saving}
                disabled={finished || !notes.trim()}
                onPress={handleSaveNotes}
              />
              <Button
                title="Complete visit"
                size="lg"
                variant="ghost"
                style={styles.outlineButton}
                disabled={saving || finished}
                onPress={() => confirmOutcome("complete")}
              />
              <Button
                title="Mark no-show"
                size="md"
                variant="ghost"
                disabled={saving || finished}
                onPress={() => confirmOutcome("no_show")}
              />
            </View>
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  buttonStack: {
    gap: spacing.xs,
    marginTop: spacing.sm,
  },
  // Wise "Do this later": white pill with a 1pt ink outline.
  outlineButton: {
    borderColor: colors.ink,
    borderWidth: 1,
  },
  container: {
    backgroundColor: colors.background,
    flex: 1,
  },
  content: {
    gap: spacing.md + spacing.xxs,
    paddingHorizontal: spacing.gutter,
    paddingVertical: spacing.md,
    paddingBottom: spacing.xxl,
  },
  errorPanel: {
    backgroundColor: colors.dangerSubtle,
  },
  errorText: {
    color: colors.danger,
    flex: 1,
  },
  field: {
    gap: spacing.xs,
  },
  headerBlock: {
    gap: spacing.xs,
  },
  label: {
    color: colors.label,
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
  notesInput: { minHeight: 120 },
  planInput: { minHeight: 80 },
  // A single grey panel for the one notice on screen.
  panelRow: {
    alignItems: "center",
    backgroundColor: colors.systemBackground,
    borderCurve: "continuous",
    borderRadius: radius.lg,
    flexDirection: "row",
    gap: spacing.sm,
    padding: spacing.md,
  },
  successText: {
    color: colors.label,
    flex: 1,
    fontWeight: "600",
  },
  textInput: {
    backgroundColor: colors.tertiaryBackground,
    borderColor: colors.inputUnderline,
    borderCurve: "continuous",
    borderRadius: radius.sm,
    borderWidth: 1,
    color: colors.label,
    fontSize: 16,
    lineHeight: 22,
    minHeight: sizes.input,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
    textAlignVertical: "top",
  },
  title: {
    color: colors.label,
    fontSize: 32,
    lineHeight: 38,
  },
});
