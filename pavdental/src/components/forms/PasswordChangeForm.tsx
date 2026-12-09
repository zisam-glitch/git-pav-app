import { MIN_PASSWORD_LENGTH } from "@/features/auth/password-rules";
import { useState } from "react";
import { View, StyleSheet, Alert, TouchableOpacity } from "react-native";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ThemedText } from "../themed-text";
import { AppIcon } from "../app-icon";
import { Input } from "../input";
import { Button } from "../button";
import { FormFrame, FormSection } from "./form-frame";
import { colors, spacing, radius } from "@/theme";

import {
  passwordChangeSchema,
  PasswordChangeFormData,
} from "@/features/account/account-schemas";

export { passwordChangeSchema, PasswordChangeFormData };

export interface PasswordChangeFormProps {
  onSubmit: (data: PasswordChangeFormData) => Promise<void>;
  isLoading?: boolean;
  onCancel?: () => void;
}

export function PasswordChangeForm({
  onSubmit,
  isLoading = false,
  onCancel,
}: PasswordChangeFormProps) {
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);

  const {
    handleSubmit,
    formState: { errors, isDirty },
    setValue,
    watch,
  } = useForm<PasswordChangeFormData>({
    resolver: zodResolver(passwordChangeSchema),
    defaultValues: {
      currentPassword: "",
      newPassword: "",
      confirmPassword: "",
    },
  });

  const newPassword = watch("newPassword") || "";

  // Requirements checks
  const hasMinLength = newPassword.length >= MIN_PASSWORD_LENGTH;

  const handleFormSubmit = async (data: PasswordChangeFormData) => {
    try {
      await onSubmit(data);
    } catch (error: unknown) {
      Alert.alert("Error", (error instanceof Error && error.message) || "Failed to change password. Please verify current password.");
    }
  };

  return (
    <FormFrame
      title="Change password"
      onBack={onCancel}
      footer={
        <Button
          title={isLoading ? "Updating password..." : "Update password"}
          onPress={handleSubmit(handleFormSubmit)}
          disabled={isLoading || !isDirty}
          loading={isLoading}
        />
      }
    >
      <FormSection title="Current credentials">
        <Input
          placeholder="Enter current account password"
          secureTextEntry={!showCurrent}
          rightSlot={
            <TouchableOpacity accessibilityRole="button" accessibilityLabel={showCurrent ? "Hide current password" : "Show current password"} onPress={() => setShowCurrent(!showCurrent)} hitSlop={8}>
              <ThemedText style={styles.toggleShow}>{showCurrent ? "Hide" : "Show"}</ThemedText>
            </TouchableOpacity>
          }
          error={errors.currentPassword?.message}
          value={watch("currentPassword")}
          onChangeText={(txt) => setValue("currentPassword", txt, { shouldDirty: true, shouldValidate: true })}
          editable={!isLoading}
        />
      </FormSection>

      <FormSection title="New password">
        <Input
          placeholder="Create strong new password"
          secureTextEntry={!showNew}
          rightSlot={
            <TouchableOpacity accessibilityRole="button" accessibilityLabel={showNew ? "Hide new password" : "Show new password"} onPress={() => setShowNew(!showNew)} hitSlop={8}>
              <ThemedText style={styles.toggleShow}>{showNew ? "Hide" : "Show"}</ThemedText>
            </TouchableOpacity>
          }
          error={errors.newPassword?.message}
          value={newPassword}
          onChangeText={(txt) => setValue("newPassword", txt, { shouldDirty: true, shouldValidate: true })}
          editable={!isLoading}
        />

        {/* Requirements Checklist */}
        <View style={styles.requirementsCard}>
          <ThemedText variant="caption" style={styles.reqTitle}>
            Password requirements:
          </ThemedText>
          <View style={styles.reqItem}>
            <AppIcon name="checkCircle" size={16} color={hasMinLength ? colors.success : colors.tertiaryLabel} variant={hasMinLength ? "Bold" : "Linear"} />
            <ThemedText variant="caption" style={hasMinLength ? styles.reqPassText : styles.reqText}>
              At least {MIN_PASSWORD_LENGTH} characters. Three or four random words work well.
            </ThemedText>
          </View>
        </View>

        <Input
          label="Confirm new password *"
          placeholder="Repeat new password"
          secureTextEntry={!showNew}
          error={errors.confirmPassword?.message}
          value={watch("confirmPassword")}
          onChangeText={(txt) => setValue("confirmPassword", txt, { shouldDirty: true, shouldValidate: true })}
          editable={!isLoading}
        />
      </FormSection>

    </FormFrame>
  );
}

const styles = StyleSheet.create({
  reqItem: {
    alignItems: "center",
    flexDirection: "row",
    gap: spacing.xs,
  },
  reqPassText: {
    color: colors.success,
    fontWeight: "500",
  },
  reqText: {
    color: colors.secondaryLabel,
  },
  reqTitle: {
    color: colors.secondaryLabel,
    fontWeight: "600",
  },
  requirementsCard: {
    backgroundColor: colors.systemBackground,
    borderRadius: radius.lg,
    gap: spacing.xs,
    marginTop: spacing.xs,
    padding: spacing.md,
  },
  toggleShow: {
    color: colors.ink,
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "600",
  },
});

