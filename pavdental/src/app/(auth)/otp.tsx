import { useEffect, useState } from "react";
import {
  View,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Pressable,
  Keyboard,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { ThemedText, Input, Button, IconButton, OtpInput, bottomSpace } from "@/components";
import { colors, spacing, radius, controlMetrics } from "@/theme";
import { authApi } from "@/features/auth/auth-api";
import { authVisuals } from "@/features/auth/auth-visuals";

export default function OtpScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"phone" | "code">("phone");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [showAlternatives, setShowAlternatives] = useState(false);
  const [keyboardVisible, setKeyboardVisible] = useState(Keyboard.isVisible());

  useEffect(() => {
    const show = Keyboard.addListener(
      Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow",
      () => setKeyboardVisible(true)
    );
    const hide = Keyboard.addListener(
      Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide",
      () => setKeyboardVisible(false)
    );
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  const changeNumber = () => {
    setCode("");
    setError(null);
    setShowAlternatives(false);
    setStep("phone");
  };

  const handleSendCode = async () => {
    if (loading) return;
    if (!phone.trim()) {
      setError("Please enter your UK mobile number.");
      return;
    }

    try {
      setLoading(true);
      setError(null);
      await authApi.requestPhoneOtp(phone.trim());
      setCode("");
      setShowAlternatives(false);
      setStep("code");
    } catch (err: any) {
      setError(err?.message || "Failed to send code. Please check your number.");
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyCode = async () => {
    if (loading) return;
    if (!code.trim() || code.length < 6) {
      setError("Please enter the 6-digit verification code.");
      return;
    }

    try {
      setLoading(true);
      setError(null);
      await authApi.verifyPhoneOtp(phone.trim(), code.trim());
      // On success, redirect is handled by auth layout listener
    } catch (err: any) {
      setError(err?.message || "Invalid or expired code. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.flex}
      >
        <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: keyboardVisible ? spacing.xs : bottomSpace(insets.bottom, spacing.lg) },
          ]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          showsVerticalScrollIndicator={false}
        >
          {/* Top Bar with circular back button */}
          <View style={styles.topNav}>
            <IconButton
              icon={step === "code" ? "close" : "arrowLeft"}
              label={step === "code" ? "Close verification" : "Go back"}
              variant="soft"
              disabled={loading}
              size={step === "code" ? 28 : 24}
              style={styles.backButton}
              onPress={() => {
                if (step === "code") {
                  changeNumber();
                } else {
                  router.back();
                }
              }}
            />
          </View>

          <View style={styles.header}>
            <ThemedText variant="largeTitle" style={styles.title}>
              {step === "phone"
                ? "Verify your phone number with a code"
                : "We just sent you a code"}
            </ThemedText>
            <ThemedText variant="subhead" style={styles.subtitle}>
              {step === "phone"
                ? "We'll send you a code — it helps us keep your account secure."
                : `Enter the security code we sent by WhatsApp or text to\n••••••${phone.replace(/\D/g, "").slice(-4)}.`}
            </ThemedText>
          </View>

          {error ? (
            <View style={styles.errorBox} accessibilityRole="alert">
              <ThemedText variant="caption" style={styles.errorText}>
                {error}
              </ThemedText>
            </View>
          ) : null}

          <View style={styles.form}>
            {step === "phone" ? (
              <View style={styles.phoneSection}>
                <ThemedText variant="footnote" style={styles.phoneLabel}>
                  Your phone number
                </ThemedText>
                <View style={styles.phoneRow}>
                  <View
                    style={styles.countryCode}
                    accessibilityLabel="United Kingdom country code +44"
                  >
                    <ThemedText variant="body">+44</ThemedText>
                  </View>
                  <Input
                    accessibilityLabel="UK mobile phone"
                    containerStyle={styles.phoneNumber}
                    autoFocus
                    fieldStyle={styles.phoneField}
                    textStyle={styles.phoneInput}
                    disabled={loading}
                    keyboardType="number-pad"
                    autoComplete="tel"
                    textContentType="telephoneNumber"
                    value={phone.replace(/^\+44\s?/, "")}
                    onChangeText={(val) => {
                      setPhone(val && !val.startsWith("+") ? `+44 ${val.replace(/^0/, "")}` : val);
                      if (error) setError(null);
                    }}
                  />
                </View>
              </View>
            ) : (
              <View style={styles.otpSection}>
                <OtpInput
                  variant="login"
                  value={code}
                  invalid={Boolean(error)}
                  disabled={loading}
                  label="Security code"
                  onChange={(value) => {
                    setCode(value);
                    setError(null);
                  }}
                />

                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Try another way"
                  accessibilityState={{ expanded: showAlternatives }}
                  disabled={loading}
                  onPress={() => setShowAlternatives((shown) => !shown)}
                  style={styles.emailLink}
                >
                  <ThemedText variant="headline" style={styles.resendText}>
                    Try another way
                  </ThemedText>
                </Pressable>

                {showAlternatives ? (
                  <View style={styles.otpLinksRow}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Resend code"
                      disabled={loading}
                      onPress={handleSendCode}
                    >
                      <ThemedText variant="caption" style={styles.resendText}>
                        Resend code
                      </ThemedText>
                    </Pressable>

                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Change phone number"
                      disabled={loading}
                      onPress={changeNumber}
                      style={styles.changePhonePressable}
                    >
                      <ThemedText variant="caption" style={styles.changePhoneText}>
                        Change number
                      </ThemedText>
                    </Pressable>
                  </View>
                ) : null}
              </View>
            )}
            {step === "phone" ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Back to email sign in"
                onPress={() => router.navigate("/(auth)/sign-in")}
                style={styles.emailLink}
              >
                <ThemedText variant="headline" style={styles.emailLinkText}>
                  Back to email sign in
                </ThemedText>
              </Pressable>
            ) : null}
          </View>
        </ScrollView>
        <View
          style={[
            styles.actions,
            { paddingBottom: keyboardVisible ? 0 : bottomSpace(insets.bottom, spacing.lg) },
            keyboardVisible && styles.keyboardActions,
          ]}
        >
          <Button
            title={step === "phone" ? "Send code" : "Done"}
            style={keyboardVisible ? styles.keyboardButton : undefined}
            size="lg"
            loading={loading}
            onPress={step === "phone" ? handleSendCode : handleVerifyCode}
          />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  actions: {
    paddingHorizontal: spacing.gutter,
    paddingTop: spacing.md,
  },
  topNav: {
    marginBottom: spacing.md,
  },
  backButton: {
    backgroundColor: authVisuals.control,
    width: 40,
    height: 40,
  },
  emailLink: {
    minHeight: 44,
    justifyContent: "center",
    alignItems: "center",
  },
  emailLinkText: {
    color: colors.ink,
  },
  otpSection: {
    gap: spacing.sm,
  },
  phoneField: {
    backgroundColor: authVisuals.canvas,
    minHeight: 48,
  },
  phoneInput: {
    paddingVertical: 0,
    includeFontPadding: false,
    textAlignVertical: "center",
    // Let the native single-line input center its own font metrics.
    lineHeight: undefined,
    alignSelf: "stretch",
  },
  phoneSection: { gap: spacing.xs },
  phoneLabel: { color: colors.label, fontWeight: "600" },
  phoneRow: { flexDirection: "row", gap: spacing.sm },
  phoneNumber: { flex: 1 },
  countryCode: {
    minHeight: controlMetrics.field.height,
    minWidth: 76,
    borderWidth: controlMetrics.field.focusBorderWidth,
    borderColor: colors.ink,
    borderRadius: controlMetrics.field.radius,
    borderCurve: "continuous",
    alignItems: "center",
    justifyContent: "center",
  },
  keyboardActions: {
    paddingHorizontal: 0,
  },
  keyboardButton: {
    borderRadius: 0,
    minHeight: controlMetrics.button.height,
  },
  otpLinksRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: spacing.xs,
  },
  resendText: {
    color: colors.info,
    fontWeight: "600",
    textDecorationLine: "underline",
  },
  changePhonePressable: {
    paddingVertical: spacing.xxs,
  },
  changePhoneText: {
    color: colors.secondaryLabel,
    fontWeight: "500",
  },
  errorBox: {
    backgroundColor: colors.dangerSubtle,
    borderRadius: radius.sm,
    marginBottom: spacing.md,
    padding: spacing.sm,
  },
  errorText: {
    color: colors.danger,
  },
  flex: {
    flex: 1,
  },
  form: {
    gap: spacing.xxs,
  },
  header: {
    gap: spacing.xs,
    marginBottom: spacing.lg,
  },
  safe: {
    backgroundColor: authVisuals.canvas,
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: "flex-start",
    paddingBottom: spacing.lg,
    paddingHorizontal: spacing.gutter,
    paddingTop: spacing.xs,
  },
  subtitle: {
    color: colors.secondaryLabel,
  },
  title: {
    color: colors.label,
    fontWeight: "600",
    letterSpacing: -0.7,
  },
});
