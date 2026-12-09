import { useEffect, useState, type ComponentProps } from "react";
import { Image, Keyboard, StyleSheet, View, type TextStyle, type ViewStyle } from "react-native";
import { useFonts } from "expo-font";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Input, ThemedText, bottomSpace } from "@/components";
import { colors, spacing, controlMetrics } from "@/theme";
import { authVisuals } from "./auth-visuals";

export function useAuthKeyboard() {
  const insets = useSafeAreaInsets();
  const [visible, setVisible] = useState(Keyboard.isVisible());
  useEffect(() => {
    const subscriptions = [
      Keyboard.addListener("keyboardWillShow", () => setVisible(true)),
      Keyboard.addListener("keyboardDidShow", () => setVisible(true)),
      Keyboard.addListener("keyboardWillHide", () => setVisible(false)),
      Keyboard.addListener("keyboardDidHide", () => setVisible(false)),
    ];
    return () => subscriptions.forEach(subscription => subscription.remove());
  }, []);
  return { visible, bottom: visible ? 0 : bottomSpace(insets.bottom, spacing.md) };
}

/** The completed login's field geometry and native text centering. */
export function AuthInput(props: ComponentProps<typeof Input>) {
  return <Input {...props}
    containerStyle={[authFormStyles.fieldGroup, props.containerStyle]}
    fieldStyle={[authFormStyles.field, props.fieldStyle]}
    textStyle={[!props.multiline && authFormStyles.input, props.textStyle]}
  />;
}

export function RegistrationHero({ artwork, title, children, inverse = false }: {
  artwork: "email" | "security" | "passcode" | "profile";
  title: string;
  children?: React.ReactNode;
  inverse?: boolean;
}) {
  const [loaded] = useFonts({ WiseHeavy: require("../../../assets/wise-sans-heavy.ttf") });
  return <View style={styles.hero}>
    <Image source={{
      email: require("../../../assets/registration-email.webp"),
      security: require("../../../assets/registration-security.webp"),
      passcode: require("../../../assets/registration-passcode.webp"),
      profile: require("../../../assets/registration-profile.webp"),
    }[artwork]}
      style={styles.artwork} resizeMode="contain" accessible={false} />
    <ThemedText accessibilityRole="header" accessibilityLabel={title} variant="largeTitle" style={[
      styles.heroTitle, loaded && { fontFamily: "WiseHeavy", fontWeight: "normal" },
      inverse && { color: colors.accent },
    ]}>{title === "Check your email" ? "Check your\nemail"
      : title === "Set up passcode protection" ? "Set up passcode\nprotection"
      : title === "Tell us about yourself" ? "Tell us about\nyourself" : title}</ThemedText>
    {children}
  </View>;
}

// Shared by auth and onboarding screens; keep exported tokens typed independently
// of this file’s local component stylesheet.
export const authFormStyles = {
  fieldGroup: { gap: spacing.xxs },
  field: { backgroundColor: authVisuals.canvas, minHeight: controlMetrics.field.height, width: "100%" },
  input: { lineHeight: undefined, includeFontPadding: false, paddingVertical: 0, textAlignVertical: "center", alignSelf: "stretch" },
  control: { width: 40, height: 40, backgroundColor: authVisuals.control },
  button: { minHeight: controlMetrics.button.height },
  formTitle: { fontSize: 24, lineHeight: 30, fontWeight: "600", letterSpacing: -0.5, color: colors.label },
  keyboardButton: { borderRadius: 0, minHeight: controlMetrics.button.height },
  title: { fontSize: 30, lineHeight: 36, fontWeight: "600", letterSpacing: -0.7, color: colors.label },
} satisfies Record<string, ViewStyle | TextStyle>;
const styles = StyleSheet.create({
  hero: { alignItems: "center", gap: spacing.lg, width: "100%" },
  artwork: { width: 240, height: 240, marginBottom: 0 },
  heroTitle: { fontSize: 48, lineHeight: 44, textTransform: "uppercase", textAlign: "center", letterSpacing: -0.8, maxWidth: 360 },
});
