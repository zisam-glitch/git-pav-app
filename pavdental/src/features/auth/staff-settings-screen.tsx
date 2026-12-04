import { useState } from "react";
import { View, StyleSheet, ScrollView } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ThemedText, Button, ConfirmSheet, ListRow, IconTile, type AppIconName } from "@/components";
import { colors, spacing } from "@/theme";
import { authApi } from "@/features/auth/auth-api";
import { useCurrentUser } from "@/features/auth/auth-store";
import { toLabel } from "@/lib/text";
import { reportCaughtError } from "@/lib/caught-errors";

/**
 * Settings for clinicians and van operators: who is signed in, and Sign out.
 * On a shared practice phone the next person must not inherit the session.
 */
export function StaffSettingsScreen() {
  const user = useCurrentUser();
  const insets = useSafeAreaInsets();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  const signOut = async () => {
    setConfirming(false);
    setBusy(true);
    try {
      await authApi.signOut();
    } catch (err) {
      // The session is cleared on this phone whatever the network says.
      reportCaughtError(err, "staff-settings signOut");
    }
    setBusy(false);
  };

  const name = [user?.firstName, user?.lastName].filter(Boolean).join(" ");

  // Flat Wise detail row: outlined icon circle, value as the title, grey label below.
  const detail = (icon: AppIconName, label: string, value: string) => (
    <View key={label} accessible accessibilityLabel={`${label}: ${value}`}>
      <ListRow inset="flush" title={value} subtitle={label} left={<IconTile icon={icon} />} />
    </View>
  );

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <ThemedText variant="largeTitle" accessibilityRole="header" style={styles.pageTitle}>
          Settings
        </ThemedText>

        <View style={styles.section}>
          <ThemedText variant="title" accessibilityRole="header" style={styles.sectionTitle}>
            Signed in as
          </ThemedText>
          <View>
            {name ? detail("profile", "Name", name) : null}
            {user?.email ? detail("mail", "Email", user.email) : null}
            {user?.role ? detail("badge", "Role", toLabel(user.role)) : null}
          </View>
        </View>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(spacing.md, insets.bottom) }]}>
        <Button title="Sign out" variant="destructive" size="lg" loading={busy} onPress={() => setConfirming(true)} />
      </View>

      {confirming ? (
        <ConfirmSheet
          title="Sign out?"
          message="You will need to sign in again to see your schedule."
          confirmLabel="Sign out"
          cancelLabel="Stay signed in"
          variant="destructive"
          onConfirm={signOut}
          onCancel={() => setConfirming(false)}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.background,
    flex: 1,
  },
  content: {
    gap: spacing.lg,
    paddingHorizontal: spacing.gutter,
    paddingTop: spacing.md,
    paddingBottom: spacing.xl,
  },
  footer: {
    backgroundColor: colors.background,
    paddingHorizontal: spacing.gutter,
    paddingTop: spacing.sm,
  },
  pageTitle: { fontSize: 32, lineHeight: 38 },
  section: {
    gap: spacing.xxs,
  },
  sectionTitle: {
    fontSize: 22,
    fontWeight: "600",
    lineHeight: 28,
  },
});
