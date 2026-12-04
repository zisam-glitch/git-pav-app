import { useState } from "react";
import { View, StyleSheet, Alert, Pressable } from "react-native";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ThemedText } from "../themed-text";
import { AppIcon } from "../app-icon";
import { CheckboxMark } from "../checkbox-mark";
import { Input } from "../input";
import { Button } from "../button";
import { ToggleSwitch } from "../settings/ToggleSwitch";
import { FormFrame, FormSection } from "./form-frame";
import { colors, spacing, radius } from "@/theme";

import {
  medicalHistorySchema,
  MedicalHistoryFormData,
} from "@/features/account/account-schemas";

export { medicalHistorySchema, MedicalHistoryFormData };

export interface MedicalHistoryFormProps {
  initialData?: Partial<MedicalHistoryFormData>;
  onSubmit: (data: MedicalHistoryFormData) => Promise<void>;
  isLoading?: boolean;
}

const COMMON_ALLERGIES = [
  "Penicillin",
  "Latex",
  "Local Anaesthetics",
  "Aspirin / NSAIDs",
  "Sulphonamides",
  "Codeine",
];

const COMMON_CONDITIONS = [
  "High Blood Pressure",
  "Asthma",
  "Diabetes Type 1",
  "Diabetes Type 2",
  "Heart Disease",
  "Bleeding Disorder / Anticoagulants",
  "Epilepsy",
  "Hepatitis / Liver Disease",
  "Currently Pregnant / Nursing",
];

export function MedicalHistoryForm({
  initialData,
  onSubmit,
  isLoading = false,
}: MedicalHistoryFormProps) {
  const [hasAllergies, setHasAllergies] = useState(
    initialData?.hasAllergies ?? (initialData?.allergies && initialData.allergies.length > 0) ?? false
  );
  const [isTakingMeds, setIsTakingMeds] = useState(
    initialData?.isTakingMedications ?? (initialData?.medications && initialData.medications.length > 0) ?? false
  );

  const {
    handleSubmit,
    formState: { errors, isDirty },
    setValue,
    watch,
  } = useForm<MedicalHistoryFormData>({
    resolver: zodResolver(medicalHistorySchema),
    defaultValues: {
      hasAllergies,
      allergies: initialData?.allergies || [],
      allergyDetails: initialData?.allergyDetails || "",
      isTakingMedications: isTakingMeds,
      medications: initialData?.medications || [],
      medicationDetails: initialData?.medicationDetails || "",
      conditions: initialData?.conditions || [],
      gpSurgery: initialData?.gpSurgery || "",
      gpDoctorName: initialData?.gpDoctorName || "",
      gpPhone: initialData?.gpPhone || "",
      notes: initialData?.notes || "",
    },
  });

  const selectedAllergies = watch("allergies") || [];
  const selectedConditions = watch("conditions") || [];

  const toggleAllergyTag = (tag: string) => {
    const exists = selectedAllergies.includes(tag);
    const updated = exists ? selectedAllergies.filter((t) => t !== tag) : [...selectedAllergies, tag];
    setValue("allergies", updated, { shouldDirty: true });
  };

  const toggleCondition = (cond: string) => {
    const exists = selectedConditions.includes(cond);
    const updated = exists ? selectedConditions.filter((c) => c !== cond) : [...selectedConditions, cond];
    setValue("conditions", updated, { shouldDirty: true });
  };

  const handleFormSubmit = async (data: MedicalHistoryFormData) => {
    try {
      await onSubmit({
        ...data,
        hasAllergies,
        isTakingMedications: isTakingMeds,
      });
    } catch (error: unknown) {
      Alert.alert("Error", (error instanceof Error && error.message) || "Failed to update medical history. Please try again.");
    }
  };

  return (
    <FormFrame
      title="Medical history"
      footer={
        <Button
          title={isLoading ? "Saving clinical records..." : "Save medical history"}
          onPress={handleSubmit(handleFormSubmit)}
          disabled={isLoading || (!isDirty && !hasAllergies && !isTakingMeds)}
          loading={isLoading}
        />
      }
    >
      {/* Allergies Section */}
      <FormSection title="Allergies & adverse reactions">

        <ToggleSwitch
          label="Do you have any known allergies?"
          description="Medications, latex, food, or dental anaesthetics"
          value={hasAllergies}
          onValueChange={(val) => {
            setHasAllergies(val);
            setValue("hasAllergies", val, { shouldDirty: true });
          }}
          icon={<AppIcon name="alert" size={24} color={colors.warning} />}
        />

        {hasAllergies ? (
          <View style={styles.subContainer}>
            <ThemedText variant="caption" style={styles.subLabel}>
              Common allergens (tap to select)
            </ThemedText>
            <View style={styles.tagsRow}>
              {COMMON_ALLERGIES.map((tag) => {
                const active = selectedAllergies.includes(tag);
                return (
                  <Pressable
                    key={tag}
                    onPress={() => toggleAllergyTag(tag)}
                    style={[styles.tag, active && styles.tagActive]}
                    hitSlop={{ top: 2, bottom: 2 }}
                    accessibilityRole="button"
                    accessibilityLabel={`${tag}, ${active ? "Selected" : "Not selected"}`}
                    accessibilityState={{ selected: active }}
                  >
                    <ThemedText variant="caption" style={[styles.tagText, active && styles.tagTextActive]}>
                      {tag}
                    </ThemedText>
                  </Pressable>
                );
              })}
            </View>

            <Input
              label="Specific allergy details / symptoms"
              placeholder="e.g. Anaphylaxis to penicillin, rash with latex"
              value={watch("allergyDetails")}
              onChangeText={(txt) => setValue("allergyDetails", txt, { shouldDirty: true })}
              editable={!isLoading}
              multiline
            />
          </View>
        ) : null}
      </FormSection>

      {/* Medications Section */}
      <FormSection title="Current medications">

        <ToggleSwitch
          label="Are you taking regular medications?"
          description="Prescriptions, inhalers, blood thinners, OTC remedies"
          value={isTakingMeds}
          onValueChange={(val) => {
            setIsTakingMeds(val);
            setValue("isTakingMedications", val, { shouldDirty: true });
          }}
          icon={<AppIcon name="pill" size={24} color={colors.label} />}
        />

        {isTakingMeds ? (
          <View style={styles.subContainer}>
            <Input
              label="Medication names & daily dosages"
              placeholder="e.g. Salbutamol inhaler 2 puffs, Ramipril 5mg daily"
              value={watch("medicationDetails")}
              onChangeText={(txt) => setValue("medicationDetails", txt, { shouldDirty: true })}
              editable={!isLoading}
              multiline
            />
          </View>
        ) : null}
      </FormSection>

      {/* Medical Conditions */}
      <FormSection title="Medical conditions & clinical risk">

        <View>
          {COMMON_CONDITIONS.map((cond) => {
            const active = selectedConditions.includes(cond);
            return (
              <Pressable accessibilityLabel={cond}
                key={cond}
                onPress={() => toggleCondition(cond)}
                style={styles.conditionRow}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: active }}
              >
                <ThemedText variant="headline" style={[styles.conditionText, active && styles.conditionTextActive]}>
                  {cond}
                </ThemedText>
                <CheckboxMark checked={active} />
              </Pressable>
            );
          })}
        </View>
      </FormSection>

      {/* GP Details */}
      <FormSection title="Registered GP surgery (UK)">

        <Input
          label="GP surgery / practice name *"
          placeholder="e.g. St. Mary's Medical Practice"
          error={errors.gpSurgery?.message}
          value={watch("gpSurgery")}
          onChangeText={(txt) => setValue("gpSurgery", txt, { shouldDirty: true, shouldValidate: true })}
          editable={!isLoading}
        />

        <Input
          label="Named doctor / GP (optional)"
          placeholder="e.g. Dr. Jane Smith"
          value={watch("gpDoctorName")}
          onChangeText={(txt) => setValue("gpDoctorName", txt, { shouldDirty: true })}
          editable={!isLoading}
        />

        <Input
          label="GP surgery telephone"
          placeholder="e.g. 020 7946 0123"
          keyboardType="phone-pad"
          value={watch("gpPhone")}
          onChangeText={(txt) => setValue("gpPhone", txt, { shouldDirty: true })}
          editable={!isLoading}
        />
      </FormSection>

      {/* Clinical Notes */}
      <FormSection title="Additional clinical notes">

        <Input
          label="Special requests, dental anxiety, or past surgical history"
          placeholder="Let your dental team know anything else relevant..."
          value={watch("notes")}
          onChangeText={(txt) => setValue("notes", txt, { shouldDirty: true })}
          editable={!isLoading}
          multiline
        />
      </FormSection>

    </FormFrame>
  );
}

const styles = StyleSheet.create({
  // Flat rows on the canvas like Wise's card controls: no grey panel.
  conditionRow: {
    alignItems: "center",
    borderBottomColor: colors.separator,
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: "row",
    gap: spacing.md,
    justifyContent: "space-between",
    minHeight: 56,
  },
  conditionText: {
    color: colors.label,
    flex: 1,
  },
  conditionTextActive: {
    color: colors.ink,
    fontWeight: "600",
  },
  subContainer: {
    gap: spacing.sm,
  },
  subLabel: {
    color: colors.secondaryLabel,
    fontWeight: "600",
  },
  // Wise choice chip: outlined pill on white; the chosen one fills with ink.
  tag: {
    alignItems: "center",
    backgroundColor: colors.background,
    borderColor: colors.inputUnderline,
    borderRadius: radius.full,
    borderWidth: 1,
    justifyContent: "center",
    minHeight: 40,
    paddingHorizontal: spacing.md,
  },
  tagActive: {
    backgroundColor: colors.ink,
    borderColor: colors.ink,
  },
  tagText: {
    color: colors.label,
    fontSize: 14,
    fontWeight: "600",
    lineHeight: 20,
  },
  tagTextActive: {
    color: colors.onInk,
  },
  tagsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.xs,
  },
});
