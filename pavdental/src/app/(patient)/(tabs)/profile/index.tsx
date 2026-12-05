import { useState } from "react";
import { View, StyleSheet, ScrollView, Linking, Pressable } from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  IconTile,
  ThemedText,
  ListRow,
  Avatar,
  AppIcon,
  Badge,
  IconButton,
  ConfirmSheet,
  type AppIconName,
} from "@/components";
import { colors, spacing } from "@/theme";
import { authApi } from "@/features/auth/auth-api";
import { useAuthStore } from "@/features/auth/auth-store";
import { LEGAL_URLS } from "@/config/legal";

// ─── Profile hub — the single settings surface (absorbed the old Account tab) ──
// Identity on top, grouped disclosure below (progressive-disclosure pattern).

interface MenuRow {
  title: string;
  subtitle?: string;
  icon: AppIconName;
  route?: string;
  url?: string;
}

const groups: { heading: string; rows: MenuRow[] }[] = [
  {
    heading: "Account",
    rows: [
      {
        title: "Personal information",
        subtitle: "Name, date of birth, phone and address",
        icon: "profile",
        route: "/(patient)/(tabs)/profile/personal-info",
      },
      {
        title: "Medical history",
        icon: "clipboard",
        route: "/(patient)/(tabs)/profile/medical-history",
      },
      {
        title: "Emergency contact",
        icon: "heart",
        route: "/(patient)/(tabs)/profile/emergency-contact",
      },
      {
        title: "Dependants & family",
        icon: "users",
        route: "/(patient)/(tabs)/profile/dependants",
      },
    ],
  },
  {
    heading: "Preferences",
    rows: [
      {
        title: "Notifications",
        icon: "bell",
        route: "/(patient)/notifications",
      },
      {
        title: "Notification preferences",
        subtitle: "Choose how you get updates",
        icon: "bell",
        route: "/(patient)/(tabs)/profile/notifications",
      },
      {
        title: "Payment methods",
        subtitle: "Manage the cards saved to your account",
        icon: "creditCard",
        route: "/(patient)/(tabs)/profile/payment-methods",
      },
    ],
  },
  {
    heading: "Rewards",
    rows: [
      {
        title: "Refer a friend",
        icon: "gift",
        route: "/(patient)/(tabs)/profile/refer",
      },
    ],
  },
  {
    heading: "Security & privacy",
    rows: [
      {
        title: "Security & privacy",
        subtitle: "Change your security and privacy settings",
        icon: "lock",
        route: "/(patient)/(tabs)/profile/security",
      },
      {
        title: "Active sessions",
        icon: "smartphone",
        route: "/(patient)/(tabs)/profile/sessions",
      },
      {
        title: "Privacy and consent",
        icon: "shield",
        route: "/(patient)/(tabs)/profile/consent",
      },
    ],
  },
  {
    heading: "Help",
    rows: [
      {
        title: "Help and contact",
        icon: "phone",
        route: "/(patient)/help",
      },
    ],
  },
  {
    heading: "Legal & policies",
    rows: [
      {
        title: "Privacy notice",
        icon: "shieldCheck",
        url: LEGAL_URLS.privacy,
      },
      {
        title: "Terms of service",
        icon: "fileText",
        url: LEGAL_URLS.terms,
      },
      {
        title: "Complaints procedure",
        icon: "flag",
        url: LEGAL_URLS.complaints,
      },
      {
        title: "Cookie policy",
        icon: "globe",
        url: LEGAL_URLS.cookies,
      },
    ],
  },
];

export default function ProfileScreen() {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const [confirmSignOut, setConfirmSignOut] = useState(false);

  const displayName =
    [user?.firstName, user?.lastName].filter(Boolean).join(" ") || "Your account";

  const handleSignOut = async () => {
    try {
      await authApi.signOut();
    } catch {
      // clearAuth is called inside signOut regardless — safe to ignore network errors
    }
  };

  const renderGroup = (heading: string, rows: MenuRow[]) => (
    <View key={heading} style={styles.group}>
      <ThemedText variant="title" style={styles.groupHeading}>
        {heading}
      </ThemedText>
      <View>
        {rows.map((row) => (
          <ListRow
            inset="flush"
            key={row.route || row.url || row.title}
            title={row.title}
            subtitle={row.subtitle}
            left={<IconTile icon={row.icon} />}
            right={
              row.url ? (
                <AppIcon name="externalLink" size={20} color={colors.label} />
              ) : (
                <AppIcon name="chevronRight" size={20} color={colors.label} />
              )
            }
            onPress={() => {
              if (row.url) {
                Linking.openURL(row.url).catch(() => {});
              } else if (row.route) {
                router.push(row.route as never);
              }
            }}
          />
        ))}
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.content}>
        {/* Wise profile header (Mobbin 049379d3): round back circle on its own
            row, then a centred identity block: large avatar, name, a grey
            detail line and the login email in a soft pill, as Wise shows the
            @handle. The whole block opens Personal information. */}
        <View style={styles.backRow}>
          <IconButton
            icon="arrowLeft"
            label="Close profile"
            variant="soft"
            onPress={() => router.back()}
          />
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Profile, ${displayName}`}
          accessibilityHint="Opens your personal information"
          onPress={() => router.push("/(patient)/(tabs)/profile/personal-info" as never)}
          style={({ pressed }) => [styles.identity, pressed && styles.pressed]}
        >
          <Avatar name={displayName} size="xl" variant="outline" />
          <ThemedText accessibilityRole="header" style={styles.name} numberOfLines={2}>
            {displayName}
          </ThemedText>
          <ThemedText style={styles.detail}>Manage your details and preferences</ThemedText>
          {user?.email ? (
            <View style={styles.handle}>
              <ThemedText style={styles.handleText} numberOfLines={1}>{user.email}</ThemedText>
            </View>
          ) : null}
        </Pressable>

        {groups
          // Referral codes are for patients only.
          .filter((g) => g.heading !== "Rewards" || user?.role === "patient")
          .map((g) => renderGroup(g.heading, g.rows))}

        {/* Portal Role Switcher (development opt-in only) */}
        {__DEV__ && process.env.EXPO_PUBLIC_ENABLE_ROLE_SWITCHER === "true" ? (
          <View style={styles.group}>
            <ThemedText variant="title" style={styles.groupHeading}>
              Switch App Role (Demo & Verification)
            </ThemedText>
            <View>
              <ListRow
            inset="flush"
                title="Clinician portal (dentist)"
                subtitle="Schedule, tooth chart and prescriptions"
                left={
                  <IconTile icon="userCheck" />
                }
                right={<Badge label="Clinician" variant="info" />}
                onPress={() => {
                  useAuthStore.getState().updateUser({
                    role: "clinician",
                    email: "clinician@example.test",
                    firstName: "Demo",
                    lastName: "Clinician",
                  });
                  router.replace("/(clinician)/schedule" as any);
                }}
              />
              <ListRow
            inset="flush"
                title="Mobile van operator portal"
                subtitle="Unit 01 Dispatch · real-time stops, en route and on-site triage"
                left={
                  <IconTile icon="navigation" />
                }
                right={<Badge label="Operator" variant="warning" />}
                onPress={() => {
                  useAuthStore.getState().updateUser({
                    role: "operator",
                    email: "operator@example.test",
                    firstName: "Test",
                    lastName: "Operator",
                  });
                  router.replace("/(operator)/route" as any);
                }}
              />
            </View>
          </View>
        ) : null}

        {/* Account actions */}
        <View style={styles.group}>
          <ThemedText variant="title" style={styles.groupHeading}>
            Account
          </ThemedText>
          <View>
            <ListRow
            inset="flush"
              title="Sign out"
              left={
                <IconTile icon="logOut" />
              }
              onPress={() => setConfirmSignOut(true)}
            />
            <ListRow
            inset="flush"
              title="Delete account"
              subtitle="Permanently remove your account and data"
              left={
                <IconTile icon="trash" iconColor={colors.danger} />
              }
              onPress={() => router.push("/(patient)/(tabs)/profile/delete-account" as never)}
            />
          </View>
        </View>
      </ScrollView>

      {confirmSignOut ? (
        <ConfirmSheet
          title="Sign out?"
          message="You will need to sign in again to access your appointments and records. This device will be remembered."
          confirmLabel="Sign out"
          cancelLabel="Stay signed in"
          variant="destructive"
          onConfirm={() => {
            setConfirmSignOut(false);
            handleSignOut();
          }}
          onCancel={() => setConfirmSignOut(false)}
        />
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    backgroundColor: colors.background,
    flex: 1,
  },
  content: {
    gap: spacing.lg,
    paddingBottom: spacing.xxl,
    paddingHorizontal: spacing.gutter,
    paddingTop: spacing.xs,
  },
  // Back circle row, as FlowHeader draws it on the other profile screens.
  backRow: {
    alignItems: "flex-start",
    marginBottom: -spacing.xs,
  },
  identity: {
    alignItems: "center",
    gap: spacing.xxs,
    paddingBottom: spacing.md,
  },
  pressed: {
    opacity: 0.7,
  },
  // Wise large title 32/38 bold.
  name: {
    color: colors.label,
    fontSize: 32,
    fontWeight: "600",
    letterSpacing: -0.8,
    lineHeight: 38,
    marginTop: spacing.sm,
    textAlign: "center",
  },
  // Wise lede 16/24 secondaryLabel.
  detail: {
    color: colors.secondaryLabel,
    fontSize: 16,
    lineHeight: 24,
    textAlign: "center",
  },
  // Wise @handle pill under the name: neutral fill, 14pt, fully rounded.
  handle: {
    backgroundColor: colors.inkSubtle,
    borderRadius: 999,
    marginTop: spacing.xs,
    maxWidth: "90%",
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
  },
  handleText: {
    color: colors.label,
    fontSize: 14,
    fontWeight: "500",
    lineHeight: 20,
  },
  group: {
    gap: spacing.xxs,
    marginTop: spacing.xs,
  },
  groupHeading: {
    marginBottom: spacing.xxs,
  },
});
