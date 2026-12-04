import { useState } from "react";
import { View, StyleSheet, Alert, Modal } from "react-native";
import { useRouter } from "expo-router";
import * as Haptics from "expo-haptics";
import { ThemedText, ListRow, Button, Badge, AppIcon, IconTile, FormFrame, FormSection } from "@/components";
import { ToggleSwitch } from "@/components/settings/ToggleSwitch";
import { PasswordChangeForm, PasswordChangeFormData } from "@/components/forms/PasswordChangeForm";
import { useBiometrics } from "@/features/security/biometric-hooks";
import { useCurrentUser } from "@/features/auth/auth-store";
import { useChangePasswordMutation, useResendVerificationMutation } from "@/features/account/account-hooks";
import { colors, spacing } from "@/theme";
import { TwoStepCard } from "@/features/security/two-step-card";

export default function SecurityScreen() {
  const router = useRouter();
  const user = useCurrentUser();
  const {
    isSupported,
    isEnrolled,
    biometricType,
    isBiometricLockEnabled,
    toggleBiometricLock,
  } = useBiometrics();

  const [passwordModalVisible, setPasswordModalVisible] = useState(false);
  const changePassword = useChangePasswordMutation();
  const resendVerification = useResendVerificationMutation();

  const handleToggleBiometric = async (value: boolean) => {
    const success = await toggleBiometricLock(value);
    if (success) {
      try {
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } catch {
        // Haptics optional
      }
    }
  };

  const handlePasswordSubmit = async (data: PasswordChangeFormData) => {
    try {
      await changePassword.mutateAsync({
        currentPassword: data.currentPassword,
        newPassword: data.newPassword,
      });

      try {
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } catch {
        // Haptics optional
      }

      Alert.alert("Password Updated", "Your account password has been successfully updated.", [
        {
          text: "Done",
          onPress: () => setPasswordModalVisible(false),
        },
      ]);
    } catch (err: unknown) {
      try {
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      } catch {
        // Haptics optional
      }
      Alert.alert("Failed to Update Password", err instanceof Error ? err.message : "Please check your current password.");
    }
  };

  const handleResendEmail = async () => {
    try {
      const res = await resendVerification.mutateAsync();
      Alert.alert("Email Sent", res.message || "A verification link has been sent to your inbox.");
    } catch {
      Alert.alert("Error", "Could not send verification email. Please try again later.");
    }
  };

  return (
    <FormFrame title="Security & privacy">
      {/* Biometric App Lock */}
      <FormSection title="Biometric protection">
        <ToggleSwitch
          label={`${biometricType} app lock`}
          description={
            isSupported
              ? isEnrolled
                ? `Require ${biometricType} every time you open Pav Dental`
                : "No biometrics registered on this device"
              : "Biometric hardware not available on this device"
          }
          value={isBiometricLockEnabled}
          onValueChange={handleToggleBiometric}
          disabled={!isSupported || !isEnrolled}
          icon={<AppIcon name="lock" size={24} color={colors.label} />}
        />
      </FormSection>

      {/* Account Security */}
      <FormSection title="Login & passwords">
        <View>
          <ListRow
            inset="flush"
            title="Change account password"
            subtitle="Update your master security password"
            left={<IconTile icon="key" />}
            right={<AppIcon name="chevronRight" size={20} color={colors.secondaryLabel} />}
            onPress={() => setPasswordModalVisible(true)}
          />
          <ListRow
            inset="flush"
            title="Active logged-in sessions"
            subtitle="View devices and sign out other sessions"
            left={<IconTile icon="smartphone" />}
            right={<AppIcon name="chevronRight" size={20} color={colors.secondaryLabel} />}
            onPress={() => router.push("/(patient)/(tabs)/profile/sessions" as never)}
          />
          {/* Two-step sign-in: a flat row with a switch, like the rows above */}
          <TwoStepCard />
        </View>
      </FormSection>

      {/* Email Verification Status */}
      <FormSection title="Verified identity">
        {/* Flat row like the others: outlined circle, email, status, badge */}
        <View style={styles.verify}>
          <View style={styles.verifyRow}>
            <IconTile icon="mail" />
            <View style={styles.verifyInfo}>
              <ThemedText style={styles.verifyEmail} numberOfLines={1}>{user?.email}</ThemedText>
              <ThemedText style={styles.verifySub}>
                {user?.emailVerified ? "Primary email is verified" : "Email address requires verification"}
              </ThemedText>
            </View>
            <Badge
              variant={user?.emailVerified ? "success" : "warning"}
              label={user?.emailVerified ? "Verified" : "Pending"}
            />
          </View>
          {!user?.emailVerified && (
            <View style={styles.verifyAction}>
              <Button
                title={resendVerification.isPending ? "Sending..." : "Resend verification email"}
                variant="secondary"
                size="sm"
                onPress={handleResendEmail}
                disabled={resendVerification.isPending}
              />
            </View>
          )}
        </View>
      </FormSection>

      {/* Privacy */}
      <FormSection title="Data privacy & legal">
        <View>
          <ListRow
            inset="flush"
            title="Consent & data usage"
            subtitle="Signed GDPR records & retention disclosures"
            left={<IconTile icon="fileText" />}
            right={<AppIcon name="chevronRight" size={20} color={colors.secondaryLabel} />}
            onPress={() => router.push("/(patient)/(tabs)/profile/consent" as never)}
          />
        </View>
      </FormSection>

      {/* Full screen, so the keyboard never covers the Update button */}
      <Modal
        visible={passwordModalVisible}
        animationType="slide"
        presentationStyle="fullScreen"
        onRequestClose={() => setPasswordModalVisible(false)}
      >
        <PasswordChangeForm
          onSubmit={handlePasswordSubmit}
          isLoading={changePassword.isPending}
          onCancel={() => setPasswordModalVisible(false)}
        />
      </Modal>
    </FormFrame>
  );
}

const styles = StyleSheet.create({
  verify: {
    gap: spacing.xs,
  },
  verifyAction: { alignItems: "flex-start", paddingLeft: 64 },
  verifyEmail: { fontSize: 16, lineHeight: 24, fontWeight: "600", color: colors.label },
  verifyInfo: {
    flex: 1,
    gap: 2,
  },
  verifyRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: spacing.md,
    minHeight: 72,
  },
  verifySub: { fontSize: 14, lineHeight: 20, color: colors.secondaryLabel },
});
