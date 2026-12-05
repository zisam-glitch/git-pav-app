import { useState } from "react";
import { View, StyleSheet, ScrollView, Alert, ActivityIndicator, Linking } from "react-native";
import { useRouter, useLocalSearchParams } from "expo-router";
import { ThemedText, Input, Button, ErrorState, ToggleSwitch, IconTile, type AppIconName, useBottomSpace } from "@/components";
import { colors, radius, spacing, sizes } from "@/theme";
import { useCurrentUser } from "@/features/auth/auth-store";
import {
  useClinicalContext,
  useIssuePrescriptionMutation,
  usePrescriptionPdfLinkMutation,
} from "@/features/hooks/use-dental-api";
import { summariseMedicalHistory, describeList } from "@/features/clinical/medical-summary";

// Prescribing is only possible against a real appointment: the patient, their
// address and their recorded allergies all come from the API. Nothing is
// pre-filled, and a missing record says "Not recorded", never "none" (MC-1).
export default function ClinicianRxDispenseScreen() {
  // The footer keeps clear of the iPhone home indicator and the Android navigation bar.
  const footerBottom = useBottomSpace(spacing.sm);
  const router = useRouter();
  const currentUser = useCurrentUser();
  const { appointmentId } = useLocalSearchParams<{ appointmentId?: string }>();

  const context = useClinicalContext(appointmentId);
  const issueMutation = useIssuePrescriptionMutation();
  const pdfLinkMutation = usePrescriptionPdfLinkMutation();

  const [medication, setMedication] = useState("");
  const [dosageInstructions, setDosageInstructions] = useState("");
  const [pharmacyName, setPharmacyName] = useState("");
  const [allergiesChecked, setAllergiesChecked] = useState(false);
  const isSubmitting = issueMutation.isPending;

  const clinicianName = currentUser?.firstName ? `${currentUser.firstName} ${currentUser.lastName}` : null;

  if (!appointmentId) {
    return (
      <View style={styles.centered}>
        <ErrorState illustration="notFound" message="Open a prescription from a patient's appointment. There is no patient selected." />
      </View>
    );
  }
  if (context.isLoading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator accessibilityLabel="Loading patient record" />
      </View>
    );
  }
  if (context.isError || !context.data) {
    return (
      <View style={styles.centered}>
        <ErrorState
          message="Couldn't load this patient's record, so a prescription can't be written."
          onRetry={() => context.refetch()}
        />
      </View>
    );
  }

  const { patient } = context.data;
  const summary = summariseMedicalHistory(context.data.medicalHistory);
  const hasAllergyWarning = summary.allergies === null || summary.allergies.length > 0;
  const canSubmit =
    medication.trim() !== "" && dosageInstructions.trim() !== "" && pharmacyName.trim() !== "" && allergiesChecked;

  // Back to where the prescription was opened from (the consultation room, to
  // write the summary), or the schedule if there is nowhere to go back to.
  const leave = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/(clinician)/schedule");
  };

  const handleSignAndSend = async () => {
    if (!canSubmit || isSubmitting || !appointmentId) return;
    try {
      const issued = await issueMutation.mutateAsync({
        appointmentId,
        medicationName: medication.trim(),
        dosageInstructions: dosageInstructions.trim(),
        dispensingPharmacy: pharmacyName.trim(),
      });

      // The visit is not ended here. Ending a video consult saves the summary the
      // patient reads, and that is the dentist's to write: an automatic one would
      // put words in their mouth, and the first summary saved is the only one kept.
      // Decisions log #4: a pharmacy needs the prescriber's own signature, so
      // the PDF is printed and signed in ink before it goes to the patient.
      const next =
        "Print the PDF and sign it in ink before giving it to the patient. A copy is in their app for their records. The visit is still open: record the summary to end it.";
      Alert.alert("Prescription issued", issued.reference ? `Reference ${issued.reference}. ${next}` : next, [
        { text: "Done", style: "cancel", onPress: leave },
        {
          text: "Open PDF to print",
          onPress: async () => {
            try {
              const { url } = await pdfLinkMutation.mutateAsync(issued.id);
              await Linking.openURL(url);
            } catch (err: any) {
              Alert.alert("Couldn't open the prescription", err?.message || "Open it from the patient's prescriptions instead.");
            } finally {
              leave();
            }
          },
        },
      ]);
    } catch (err: any) {
      Alert.alert("Prescription not saved", err?.message || "The prescription wasn't saved");
    }
  };

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <ThemedText variant="largeTitle" accessibilityRole="header" style={styles.title}>
            Prescription
          </ThemedText>
          {clinicianName ? (
            <ThemedText variant="body" style={styles.lede}>
              Prescriber: {clinicianName}
            </ThemedText>
          ) : null}
        </View>

        {/* Who it is for, and what they reported: flat rows on the canvas (Wise). */}
        <View style={styles.section}>
          <ThemedText variant="overline" accessibilityRole="header" style={styles.sectionTitle}>
            Patient
          </ThemedText>
          <InfoRow icon="profile" title={`${patient.firstName} ${patient.lastName}`}>
            {context.data.guardian ? (
              <ThemedText variant="footnote" style={styles.rowDetail}>
                Child, booked by parent or guardian {context.data.guardian.firstName} {context.data.guardian.lastName}
              </ThemedText>
            ) : null}
            <ThemedText variant="footnote" style={styles.rowDetail}>
              {patient.address ?? "Address not recorded"}
            </ThemedText>
          </InfoRow>

          <InfoRow icon="alert" title="Allergies" warning={hasAllergyWarning}>
            <ThemedText
              variant="footnote"
              style={hasAllergyWarning ? styles.allergyWarning : styles.rowDetail}
              accessibilityRole={hasAllergyWarning ? "alert" : undefined}
            >
              {describeList(summary.allergies, "No known allergies (as reported by the patient)")}
            </ThemedText>
          </InfoRow>

          <InfoRow icon="pill" title="Current medications">
            <ThemedText variant="footnote" style={styles.rowDetail}>
              {describeList(summary.medications, "None reported")}
            </ThemedText>
          </InfoRow>

          {summary.conditions.length > 0 ? (
            <InfoRow icon="stethoscope" title="Conditions">
              <ThemedText variant="footnote" style={styles.rowDetail}>
                {summary.conditions.join(", ")}
              </ThemedText>
            </InfoRow>
          ) : null}
        </View>

        <View style={styles.form}>
          {/* Wise form: a grey caption over a hairline splits who from what. */}
          <ThemedText variant="overline" accessibilityRole="header" style={styles.sectionTitle}>
            Prescription details
          </ThemedText>
          <Input label="Medicine, strength and form" value={medication} onChangeText={setMedication} />
          <Input label="Dose and frequency" value={dosageInstructions} onChangeText={setDosageInstructions} />
          <Input label="Dispensing pharmacy" value={pharmacyName} onChangeText={setPharmacyName} />
          <ToggleSwitch
            label="I have checked this prescription against the patient's allergies and medications"
            icon={<IconTile icon="shieldCheck" />}
            value={allergiesChecked}
            onValueChange={setAllergiesChecked}
          />
        </View>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: footerBottom }]}>
        <Button
          title={isSubmitting ? "Saving..." : "Sign and save prescription"}
          size="lg"
          loading={isSubmitting}
          disabled={!canSubmit || isSubmitting}
          onPress={handleSignAndSend}
        />
      </View>
    </View>
  );
}

/** A flat Wise list row: 48pt outlined icon, semibold title, grey detail lines. */
function InfoRow({
  icon,
  title,
  warning = false,
  children,
}: {
  icon: AppIconName;
  title: string;
  warning?: boolean;
  children?: React.ReactNode;
}) {
  return (
    // A warning reads as Wise's notice panel: grey panel, icon in a filled circle.
    <View style={[styles.infoRow, warning && styles.warningPanel]}>
      <IconTile icon={icon} iconColor={warning ? colors.danger : undefined} style={warning ? styles.warningTile : undefined} />
      <View style={styles.infoText}>
        <ThemedText variant="headline" style={styles.rowTitle}>
          {title}
        </ThemedText>
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  allergyWarning: {
    color: colors.danger,
    fontWeight: "600",
  },
  centered: {
    alignItems: "center",
    backgroundColor: colors.background,
    flex: 1,
    justifyContent: "center",
    padding: spacing.md,
  },
  container: {
    backgroundColor: colors.background,
    flex: 1,
  },
  content: {
    gap: spacing.lg,
    paddingHorizontal: spacing.gutter,
    paddingTop: spacing.xs,
    paddingBottom: spacing.xxl,
  },
  footer: {
    backgroundColor: colors.background,
    paddingHorizontal: spacing.gutter,
    paddingVertical: spacing.sm,
  },
  form: {
    gap: spacing.md,
  },
  header: {
    gap: spacing.xs,
  },
  infoRow: {
    alignItems: "flex-start",
    flexDirection: "row",
    gap: spacing.md,
    minHeight: sizes.row,
    paddingVertical: spacing.sm,
  },
  infoText: {
    flex: 1,
    gap: 2,
    paddingTop: 2,
  },
  lede: {
    color: colors.secondaryLabel,
    fontSize: 16,
    lineHeight: 24,
  },
  rowDetail: {
    color: colors.secondaryLabel,
    fontSize: 14,
    lineHeight: 20,
  },
  rowTitle: {
    color: colors.label,
    fontSize: 16,
    lineHeight: 24,
  },
  section: {
    gap: spacing.xxs,
  },
  // Wise form caption: grey 14pt over a hairline.
  sectionTitle: {
    borderBottomColor: colors.separator,
    borderBottomWidth: StyleSheet.hairlineWidth,
    color: colors.secondaryLabel,
    marginBottom: spacing.xxs,
    paddingBottom: spacing.xs,
  },
  title: {
    color: colors.label,
    fontSize: 32,
    letterSpacing: -0.8,
    lineHeight: 38,
  },
  warningPanel: {
    backgroundColor: colors.systemBackground,
    borderCurve: "continuous",
    borderRadius: radius.lg,
    marginVertical: spacing.xxs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
  },
  warningTile: {
    backgroundColor: colors.dangerSubtle,
    borderColor: colors.dangerSubtle,
  },
});
