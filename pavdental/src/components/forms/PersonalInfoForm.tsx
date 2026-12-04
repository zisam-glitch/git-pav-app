import type { ReactNode } from "react";
import { View, StyleSheet, Alert, Pressable } from "react-native";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ThemedText } from "../themed-text";
import { Input } from "../input";
import { Button } from "../button";
import { Badge } from "../badge";
import { FormFrame } from "./form-frame";
import { colors, radius, spacing } from "@/theme";

import {
  personalInfoSchema,
  PersonalInfoFormData,
} from "@/features/account/account-schemas";
import { PRACTICE_CONFIG } from "@/config/practice";

export { personalInfoSchema, PersonalInfoFormData };

export interface PersonalInfoFormProps {
  initialData?: Partial<PersonalInfoFormData>;
  email?: string;
  isEmailVerified?: boolean;
  onSubmit: (data: PersonalInfoFormData) => Promise<void>;
  isLoading?: boolean;
}

const GENDER_OPTIONS: { label: string; value: PersonalInfoFormData["gender"] }[] = [
  { label: "Male", value: "male" },
  { label: "Female", value: "female" },
  { label: "Other", value: "other" },
  { label: "Prefer not to say", value: "prefer_not_to_say" },
];

// Wise edit-details layout (Mobbin 2905fe85, "Tell us about yourself"):
// large title, fields grouped under grey captions with a hairline, and Save
// pinned at the bottom. The back circle cancels.
export function PersonalInfoForm({
  initialData,
  email,
  isEmailVerified = false,
  onSubmit,
  isLoading = false,
}: PersonalInfoFormProps) {
  const {
    handleSubmit,
    formState: { errors, isDirty },
    setValue,
    watch,
  } = useForm<PersonalInfoFormData>({
    resolver: zodResolver(personalInfoSchema),
    defaultValues: {
      firstName: initialData?.firstName || "",
      lastName: initialData?.lastName || "",
      dob: initialData?.dob || "",
      gender: initialData?.gender || "prefer_not_to_say",
      addressLine1: initialData?.addressLine1 || "",
      addressLine2: initialData?.addressLine2 || "",
      city: initialData?.city || "",
      postcode: initialData?.postcode || "",
      phone: initialData?.phone || "",
    },
  });

  const selectedGender = watch("gender");

  const handleFormSubmit = async (data: PersonalInfoFormData) => {
    try {
      await onSubmit(data);
    } catch (error: unknown) {
      Alert.alert("Error", (error instanceof Error && error.message) || "Failed to update profile. Please try again.");
    }
  };

  return (
    <FormFrame
      title="Personal information"
      footer={
        <Button
          title={isLoading ? "Saving changes..." : "Save changes"}
          onPress={handleSubmit(handleFormSubmit)}
          disabled={isLoading || !isDirty}
          loading={isLoading}
        />
      }
    >
      {/* Account identity (read-only) */}
      {email ? (
        <FieldGroup title="Account login email">
          {/* Flat read-only row with inline helper text (Wise about-yourself), no grey box. */}
          <View style={styles.readOnly}>
            <View style={styles.emailRow}>
              <ThemedText style={styles.email} numberOfLines={1}>{email}</ThemedText>
              <Badge
                variant={isEmailVerified ? "success" : "warning"}
                label={isEmailVerified ? "Verified" : "Unverified"}
              />
            </View>
            <ThemedText style={styles.muted}>
              Account login email is managed via security settings to protect your dental identity.
            </ThemedText>
          </View>
        </FieldGroup>
      ) : null}

      <FieldGroup title="Patient identity">
        <Input
          label="First name *"
          placeholder="Enter your first name"
          error={errors.firstName?.message}
          value={watch("firstName")}
          onChangeText={(text) => setValue("firstName", text, { shouldDirty: true, shouldValidate: true })}
          editable={!isLoading}
        />

        <Input
          label="Last name *"
          placeholder="Enter your last name"
          error={errors.lastName?.message}
          value={watch("lastName")}
          onChangeText={(text) => setValue("lastName", text, { shouldDirty: true, shouldValidate: true })}
          editable={!isLoading}
        />

        <Input
          label="Date of birth (YYYY-MM-DD) *"
          placeholder="e.g. 1990-05-14"
          error={errors.dob?.message}
          value={watch("dob")}
          onChangeText={(text) => setValue("dob", text, { shouldDirty: true, shouldValidate: true })}
          editable={!isLoading}
        />

        <View style={styles.choiceGroup} accessibilityRole="radiogroup" accessibilityLabel="Gender">
          <ThemedText style={styles.fieldLabel}>Gender *</ThemedText>
          <View style={styles.pills}>
            {GENDER_OPTIONS.map((opt) => {
              const active = selectedGender === opt.value;
              return (
                <Pressable
                  accessibilityLabel={opt.label}
                  key={opt.value}
                  disabled={isLoading}
                  onPress={() => setValue("gender", opt.value, { shouldDirty: true, shouldValidate: true })}
                  style={[styles.genderPill, active && styles.genderPillActive]}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: active, disabled: isLoading }}
                >
                  <ThemedText style={[styles.pillText, active && styles.pillTextActive]}>{opt.label}</ThemedText>
                </Pressable>
              );
            })}
          </View>
          {errors.gender?.message ? <ThemedText style={styles.fieldError}>{errors.gender.message}</ThemedText> : null}
        </View>
      </FieldGroup>

      <FieldGroup title="Residential address (UK)">
        <Input
          label="Address line 1 *"
          placeholder="Street name & house number"
          error={errors.addressLine1?.message}
          value={watch("addressLine1")}
          onChangeText={(text) => setValue("addressLine1", text, { shouldDirty: true, shouldValidate: true })}
          editable={!isLoading}
        />

        <Input
          label="Address line 2 (optional)"
          placeholder="Flat, suite, unit"
          error={errors.addressLine2?.message}
          value={watch("addressLine2")}
          onChangeText={(text) => setValue("addressLine2", text, { shouldDirty: true, shouldValidate: true })}
          editable={!isLoading}
        />

        <Input
          label="City / town *"
          placeholder={`e.g. ${PRACTICE_CONFIG.exampleCity}`}
          error={errors.city?.message}
          value={watch("city")}
          onChangeText={(text) => setValue("city", text, { shouldDirty: true, shouldValidate: true })}
          editable={!isLoading}
        />

        <Input
          label="Postcode *"
          placeholder={`e.g. ${PRACTICE_CONFIG.examplePostcode}`}
          autoCapitalize="characters"
          error={errors.postcode?.message}
          value={watch("postcode")}
          onChangeText={(text) => setValue("postcode", text.toUpperCase(), { shouldDirty: true, shouldValidate: true })}
          editable={!isLoading}
        />
      </FieldGroup>

      <FieldGroup title="Direct contact">
        <Input
          label="Mobile phone *"
          placeholder="+44 7XXX XXXXXX"
          keyboardType="phone-pad"
          error={errors.phone?.message}
          value={watch("phone")}
          onChangeText={(text) => setValue("phone", text, { shouldDirty: true, shouldValidate: true })}
          editable={!isLoading}
        />
      </FieldGroup>
    </FormFrame>
  );
}

/**
 * Wise form group ("Tell us about yourself", Mobbin 2905fe85): a grey 14pt
 * caption over a full-width hairline, then the fields 16pt apart. Wise uses
 * this instead of large section headings inside a form.
 */
function FieldGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={groupStyles.group}>
      <View style={groupStyles.caption}>
        <ThemedText variant="overline" accessibilityRole="header">{title}</ThemedText>
      </View>
      {children}
    </View>
  );
}

const groupStyles = StyleSheet.create({
  group: { gap: spacing.md, marginTop: spacing.lg },
  caption: {
    borderBottomColor: colors.separator,
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingBottom: spacing.xs,
  },
});

const styles = StyleSheet.create({
  readOnly: {
    gap: 4,
  },
  emailRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: 12,
    justifyContent: "space-between",
  },
  email: { flex: 1, fontSize: 16, lineHeight: 22, fontWeight: "600", color: colors.label },
  muted: { fontSize: 14, lineHeight: 20, color: colors.secondaryLabel },
  fieldError: { fontSize: 14, lineHeight: 20, color: colors.danger },
  fieldLabel: { fontSize: 14, lineHeight: 20, fontWeight: "600", color: colors.label },
  choiceGroup: { gap: 8 },
  pills: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  // Wise choice chip: outlined white pill; the chosen one fills.
  genderPill: {
    backgroundColor: colors.background,
    borderColor: colors.inputUnderline,
    borderRadius: radius.full,
    borderWidth: 1,
    justifyContent: "center",
    minHeight: 40,
    paddingHorizontal: 16,
  },
  genderPillActive: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  pillText: { fontSize: 14, lineHeight: 20, color: colors.label, fontWeight: "600" },
  pillTextActive: { color: colors.onAccent, fontWeight: "700" },
});
