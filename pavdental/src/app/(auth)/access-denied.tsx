import { View, StyleSheet } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Button, IconButton, Illustration, ThemedText, bottomSpace } from "@/components";
import { authApi } from "@/features/auth/auth-api";
import { colors, spacing } from "@/theme";

// Laid out like Wise's success-white screen: round close circle top-left, a
// large illustration in the top half, a big centred headline, one pill at the
// bottom. A staff account can only leave this screen by signing out, so the
// close circle signs out too.
export default function AccessDeniedScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  async function handleSignOut() {
    await authApi.signOut();
    router.replace("/(auth)/welcome");
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top + spacing.xs, paddingBottom: bottomSpace(insets.bottom, spacing.md) }]}>
      <IconButton icon="close" label="Close and sign out" variant="soft" onPress={handleSignOut} />
      <View style={styles.body}>
        <Illustration name="accessDenied" size={220} style={styles.art} />
        <ThemedText variant="largeTitle" accessibilityRole="header" style={styles.title}>
          This account uses the staff portal
        </ThemedText>
        <ThemedText variant="body" style={styles.lede}>
          Please use the Pav Dental web dashboard. Patient, clinician, and van operator accounts have dedicated mobile access.
        </ThemedText>
      </View>
      <Button title="Sign out" size="lg" onPress={handleSignOut} />
    </View>
  );
}

const styles = StyleSheet.create({
  art: { marginBottom: spacing.lg },
  body: { alignItems: "center", flex: 1, gap: spacing.xs, justifyContent: "center", paddingBottom: spacing.xxl },
  container: { backgroundColor: colors.background, flex: 1, paddingHorizontal: spacing.gutter },
  lede: { color: colors.secondaryLabel, fontSize: 16, lineHeight: 24, textAlign: "center" },
  // Wise success headline: 32/38, centred.
  title: { color: colors.label, fontSize: 32, letterSpacing: -0.8, lineHeight: 38, textAlign: "center" },
});
