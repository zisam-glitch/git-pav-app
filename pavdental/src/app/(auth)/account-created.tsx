import { useEffect, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter, useLocalSearchParams } from "expo-router";
import * as LocalAuthentication from "expo-local-authentication";
import { Button, IconButton, ThemedText } from "@/components";
import { RegistrationHero, authFormStyles } from "@/features/auth/auth-form";
import { authVisuals } from "@/features/auth/auth-visuals";
import { useAppLockStore } from "@/features/app-lock/app-lock-store";
import { useHomeActionProgressStore } from "@/features/onboarding/home-action-progress";
import { useIsAuthenticated, useAuthStore } from "@/features/auth/auth-store";
import { reportCaughtError } from "@/lib/caught-errors";
import { tokenStore } from "@/lib/token-store";
import { colors, spacing } from "@/theme";

const content = {
  verified: ["Email verified", "Your Pav Dental account is ready."],
  passcode: ["Set up passcode protection", "Lock Pav Dental when you leave the app. Unlock it with your device passcode or biometrics."],
  protected: ["App lock enabled", "Use device authentication the next time you need to unlock Pav Dental."],
  profile: ["Tell us about yourself", "Add your personal details to help us prepare for your first visit."],
} as const;

export default function AccountCreatedScreen() {
  const router = useRouter();
  const isAuthenticated = useIsAuthenticated();
  const { step: resumeStep } = useLocalSearchParams<{ step?: string }>();
  const [step, setStep] = useState<keyof typeof content>(resumeStep === "passcode" ? "passcode" : "verified");
  useEffect(() => {
    const userId = useAuthStore.getState().user?.id;
    if (step === 'passcode' && userId) useHomeActionProgressStore.getState().openItem(userId, 'protection');
  }, [step]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const enableProtection = async () => {
    if (loading) return;
    setLoading(true);
    setError(null);
    try {
      if (await LocalAuthentication.getEnrolledLevelAsync() === LocalAuthentication.SecurityLevel.NONE) {
        setError("Set a device passcode in your phone settings, then try again.");
        return;
      }

      const confirmed = await useAppLockStore.getState().unlock();
      if (!confirmed) {
        setError("Device authentication did not complete. You can retry or skip this step.");
        return;
      }
      await tokenStore.setBiometricEnabled(true);
      useAppLockStore.getState().setRequiresBiometric(true);
      setStep("protected");
    } catch (cause) {
      reportCaughtError(cause, "register app lock setup");
      setError("Could not enable app lock. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const openProfile = () => {
    if (isAuthenticated) router.replace("/onboarding/profile");
    else router.replace({ pathname: "/(auth)/sign-in", params: { setupProfile: "1" } });
  };

  const [title, description] = content[step];
  const settingUpPasscode = step === "passcode";
  const protectionEnabled = step === "protected";
  const settingUpProfile = step === "profile";

  const skipPasscode = () => {
    setError(null);
    setStep("profile");
  };

  return (
    <SafeAreaView style={[styles.screen, protectionEnabled && styles.protectedScreen]}>
      {protectionEnabled && <StatusBar style="light" />}
      {(settingUpPasscode || settingUpProfile) && (
        <View style={styles.setupNav}>
          <IconButton icon="close" label={settingUpProfile ? "Close profile setup" : "Close passcode setup"} variant="soft" size={28} style={authFormStyles.control} disabled={loading} onPress={settingUpProfile ? () => router.replace(isAuthenticated ? "/(patient)/(tabs)/home" : "/(auth)/sign-in") : skipPasscode} />
        </View>
      )}
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[
        styles.content, styles.heroContent,
        (settingUpPasscode || settingUpProfile) && styles.setupHeroContent,
      ]}>
        <RegistrationHero artwork={protectionEnabled ? "security" : step === "verified" ? "email" : settingUpPasscode ? "passcode" : "profile"}
          title={title} inverse={protectionEnabled} />
        <ThemedText variant="body" style={[styles.description, protectionEnabled && styles.protectedText]}>
          {description}
        </ThemedText>
        {loading && <ThemedText variant="subhead" accessibilityLiveRegion="polite">Confirm in your device’s security prompt.</ThemedText>}
        {error && <ThemedText accessibilityRole="alert" style={styles.error}>{error}</ThemedText>}
      </ScrollView>
      <View style={styles.footer}>
        {step === "verified" && <Button style={authFormStyles.button} title="Continue" onPress={() => setStep("passcode")} />}
        {step === "passcode" && (
          <>
            <Button style={authFormStyles.button} title="Enable passcode protection" onPress={enableProtection} loading={loading} />
            <Button style={authFormStyles.button} title="Skip passcode setup" variant="ghost" disabled={loading} onPress={settingUpProfile ? () => router.replace(isAuthenticated ? "/(patient)/(tabs)/home" : "/(auth)/sign-in") : skipPasscode} />
          </>
        )}
        {step === "protected" && <Button style={authFormStyles.button} title="Continue" onPress={() => setStep("profile")} />}
        {step === "profile" && (
          <>
            <Button style={authFormStyles.button} title={isAuthenticated ? "Set up my profile" : "Log in to set up my profile"} onPress={openProfile} />
            <Button style={authFormStyles.button} title="I'll do this later" variant="ghost" onPress={() => router.replace(
              isAuthenticated ? "/(patient)/(tabs)/home" : "/(auth)/sign-in"
            )} />
          </>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: authVisuals.canvas },
  content: {
    alignItems: "center",
    flexGrow: 1,
    gap: spacing.md,
    justifyContent: "center",
    padding: spacing.gutter,
  },
  heroContent: { justifyContent: "flex-start", paddingTop: 112 },
  setupNav: { paddingHorizontal: spacing.gutter, paddingTop: spacing.xs },
  // The close row occupies 48pt; subtract it from the verified hero's 112pt
  // inset so all three artwork boxes share the same vertical position.
  setupHeroContent: { paddingTop: 64 },
  protectedScreen: { backgroundColor: colors.ink },
  description: { textAlign: "center", maxWidth: 340, fontSize: 16, lineHeight: 22 },
  protectedText: { color: colors.onInk, maxWidth: 290 },
  error: { color: colors.danger, textAlign: "center" },
  footer: { gap: spacing.xs, padding: spacing.gutter },
});
