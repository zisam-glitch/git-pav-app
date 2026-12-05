import { useState } from "react";
import { View, StyleSheet, ScrollView } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ThemedText, Button, ConfirmSheet, ListRow, IconTile, type AppIconName, bottomSpace } from "@/components";
import { colors, radius, spacing } from "@/theme";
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

        {/* Wise profile head: outlined initials circle, centred name, account type under it. */}
        {name ? (
          <View style={styles.profile} accessible accessibilityLabel={`Name: ${name}`}>
            <InitialsCircle name={name} />
            <ThemedText variant="title" style={styles.profileName}>
              {name}
            </ThemedText>
            {user?.role ? (
              <ThemedText variant="footnote" style={styles.profileRole}>
                {toLabel(user.role)}
              </ThemedText>
            ) : null}
          </View>
        ) : null}

        <View style={styles.section}>
          <ThemedText variant="title" accessibilityRole="header" style={styles.sectionTitle}>
            Signed in as
          </ThemedText>
          <View>
            {user?.email ? detail("mail", "Email", user.email) : null}
            {user?.role ? detail("badge", "Role", toLabel(user.role)) : null}
          </View>
        </View>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: bottomSpace(insets.bottom, spacing.md) }]}>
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


/** Wise profile circle: 64pt white disc, hairline outline, dark initials. */
function InitialsCircle({ name }: { name: string }) {
  const initials = name
    .replace(/\(.*?\)/g, "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");
  return (
    <View style={styles.initialsCircle} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <ThemedText variant="title" style={styles.initialsText}>
        {initials || "?"}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  initialsCircle: {
    alignItems: "center",
    backgroundColor: colors.background,
    borderColor: colors.separator,
    borderRadius: radius.full,
    borderWidth: 1,
    height: 64,
    justifyContent: "center",
    width: 64,
  },
  initialsText: {
    color: colors.label,
  },
  profile: {
    alignItems: "center",
    gap: spacing.xs,
    paddingVertical: spacing.sm,
  },
  profileName: {
    color: colors.label,
    textAlign: "center",
  },
  profileRole: {
    color: colors.secondaryLabel,
  },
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
