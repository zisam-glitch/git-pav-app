import { View, StyleSheet, Alert, Pressable } from "react-native";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ThemedText } from "../themed-text";
import { AppIcon } from "../app-icon";
import { Input } from "../input";
import { Button } from "../button";
import { FormFrame, FormSection } from "./form-frame";
import { colors, spacing, radius } from "@/theme";

import {
  emergencyContactSchema,
  EmergencyContactFormData,
} from "@/features/account/account-schemas";

export { emergencyContactSchema, EmergencyContactFormData };

export interface EmergencyContactFormProps {
  initialData?: Partial<EmergencyContactFormData>;
  onSubmit: (data: EmergencyContactFormData) => Promise<void>;
  isLoading?: boolean;
}

const RELATIONSHIP_OPTIONS: EmergencyContactFormData["relationship"][] = [
  "Spouse / Partner",
  "Parent / Guardian",
  "Sibling",
  "Child",
  "Friend",
  "Other",
];

// Wise edit-details layout (Mobbin fe024deb): title, the existing note on a
// grey panel, fields, and Save pinned at the bottom. Nothing is pre-chosen for
// the relationship: a contact that was never given one must not show as a partner.
export function EmergencyContactForm({
  initialData,
  onSubmit,
  isLoading = false,
}: EmergencyContactFormProps) {
  const {
    handleSubmit,
    formState: { errors, isDirty },
    setValue,
    watch,
  } = useForm<EmergencyContactFormData>({
    resolver: zodResolver(emergencyContactSchema),
    defaultValues: {
      name: initialData?.name || "",
      relationship: initialData?.relationship,
      phone: initialData?.phone || "",
      alternativePhone: initialData?.alternativePhone || "",
    },
  });

  const selectedRelationship = watch("relationship");

  const handleFormSubmit = async (data: EmergencyContactFormData) => {
    try {
      await onSubmit(data);
    } catch (error: unknown) {
      Alert.alert("Error", (error instanceof Error && error.message) || "Failed to update emergency contact. Please try again.");
    }
  };

  return (
    <FormFrame
      title="Emergency contact"
      footer={
        <Button
          title={isLoading ? "Saving contact..." : "Save emergency contact"}
          onPress={handleSubmit(handleFormSubmit)}
          disabled={isLoading || !isDirty}
          loading={isLoading}
        />
      }
    >
      <View style={styles.infoBanner}>
        <AppIcon name="heart" size={20} color={colors.ink} />
        <ThemedText style={styles.infoText}>
          Your designated emergency contact will only be contacted in urgent situations during clinical or mobile dental appointments.
        </ThemedText>
      </View>

      <FormSection title="Contact details">
        <Input
          label="Full name *"
          placeholder="e.g. Eleanor Jenkins"
          error={errors.name?.message}
          value={watch("name")}
          onChangeText={(txt) => setValue("name", txt, { shouldDirty: true, shouldValidate: true })}
          editable={!isLoading}
        />

        <View style={styles.choiceGroup} accessibilityRole="radiogroup" accessibilityLabel="Relationship to you">
          <ThemedText style={styles.fieldLabel}>Relationship to you *</ThemedText>
          <View style={styles.pillsWrap}>
            {RELATIONSHIP_OPTIONS.map((rel) => {
              const active = selectedRelationship === rel;
              return (
                <Pressable
                  accessibilityLabel={rel}
                  key={rel}
                  disabled={isLoading}
                  onPress={() => setValue("relationship", rel, { shouldDirty: true, shouldValidate: true })}
                  style={[styles.pill, active && styles.pillActive]}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: active, disabled: isLoading }}
                >
                  <ThemedText style={[styles.pillText, active && styles.pillTextActive]}>{rel}</ThemedText>
                </Pressable>
              );
            })}
          </View>
          {errors.relationship?.message ? <ThemedText style={styles.fieldError}>{errors.relationship.message}</ThemedText> : null}
        </View>

        <Input
          label="Primary phone number *"
          placeholder="+44 7XXX XXXXXX"
          keyboardType="phone-pad"
          error={errors.phone?.message}
          value={watch("phone")}
          onChangeText={(txt) => setValue("phone", txt, { shouldDirty: true, shouldValidate: true })}
          editable={!isLoading}
        />

        <Input
          label="Alternative phone (optional)"
          placeholder="e.g. Work or landline"
          keyboardType="phone-pad"
          error={errors.alternativePhone?.message}
          value={watch("alternativePhone")}
          onChangeText={(txt) => setValue("alternativePhone", txt, { shouldDirty: true })}
          editable={!isLoading}
        />
      </FormSection>
    </FormFrame>
  );
}

const styles = StyleSheet.create({
  infoBanner: {
    alignItems: "center",
    backgroundColor: colors.systemBackground,
    borderRadius: radius.lg,
    flexDirection: "row",
    gap: 12,
    marginTop: 16,
    padding: spacing.md,
  },
  infoText: { color: colors.secondaryLabel, flex: 1, fontSize: 14, lineHeight: 20 },
  choiceGroup: { gap: 8 },
  fieldLabel: { fontSize: 14, lineHeight: 20, fontWeight: "600", color: colors.label },
  fieldError: { fontSize: 14, lineHeight: 20, color: colors.danger },
  pillsWrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  pill: {
    backgroundColor: colors.systemBackground,
    borderRadius: radius.full,
    justifyContent: "center",
    minHeight: 44,
    paddingHorizontal: 16,
  },
  pillActive: { backgroundColor: colors.accent },
  pillText: { fontSize: 14, lineHeight: 20, color: colors.secondaryLabel, fontWeight: "500" },
  pillTextActive: { color: colors.onAccent, fontWeight: "700" },
});
