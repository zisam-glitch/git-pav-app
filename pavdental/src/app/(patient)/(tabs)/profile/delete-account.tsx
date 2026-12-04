import { useState, type ReactNode } from "react";
import { View, StyleSheet, Alert } from "react-native";
import { useRouter } from "expo-router";
import * as Haptics from "expo-haptics";
import { ThemedText, Card, Button, Input, AppIcon, FormFrame } from "@/components";
import { useDeleteAccountMutation } from "@/features/account/account-hooks";
import { colors, spacing } from "@/theme";

// Wise "Before you close your account" (Mobbin 9a6f68e0): large title, then
// each part under a grey 14pt caption over a hairline ("Recommended actions")
// with 16/24 body copy, and one full-width pill at the bottom, red as on
// Wise's final "Close account" step.
function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.group}>
      <View style={styles.caption}>
        <ThemedText variant="overline" accessibilityRole="header">{title}</ThemedText>
      </View>
      {children}
    </View>
  );
}

export default function DeleteAccountScreen() {
  const router = useRouter();
  const deleteAccount = useDeleteAccountMutation();
  const [reason, setReason] = useState("");
  const [confirmText, setConfirmText] = useState("");
  const [password, setPassword] = useState("");

  // The server asks for the password, so the button waits for it too.
  const canDelete = confirmText === "DELETE" && password.length > 0 && !deleteAccount.isPending;

  const handleDelete = () => {
    if (confirmText !== "DELETE") {
      Alert.alert("Confirmation Required", 'Please type "DELETE" into the box to confirm account closure.');
      return;
    }

    Alert.alert(
      "Final Confirmation",
      "Are you sure? You'll be signed out straight away and won't be able to sign in again.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Permanently Delete",
          style: "destructive",
          onPress: async () => {
            try {
              const result = await deleteAccount.mutateAsync({
                reason: reason.trim() || undefined,
                confirmPassword: password,
              });

              try {
                await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
              } catch {
                // optional
              }

              Alert.alert("Account Closed", result.message ?? "Your account is closed and you have been signed out.", [
                {
                  text: "OK",
                  onPress: () => {
                    router.replace("/(auth)/welcome");
                  },
                },
              ]);
            } catch (err: any) {
              if (err?.code === "UPCOMING_BOOKINGS") {
                Alert.alert(
                  "Cancel your appointments first",
                  "You have upcoming appointments. Please cancel them before closing your account, as you won't be able to sign in afterwards. The usual deposit refund rules apply.",
                  [
                    { text: "Not now", style: "cancel" },
                    { text: "View appointments", onPress: () => router.replace("/(patient)/(tabs)/appointments") },
                  ]
                );
                return;
              }
              Alert.alert("Error", err?.message || "Failed to delete account. Please try again.");
            }
          },
        },
      ]
    );
  };

  return (
    <FormFrame
      title="Delete account"
      footer={
        <View style={styles.actions}>
          <Button
            title={deleteAccount.isPending ? "Closing account..." : "Permanently delete account"}
            variant="destructive"
            onPress={handleDelete}
            disabled={!canDelete}
            loading={deleteAccount.isPending}
          />
          <Button
            title="Keep my account"
            variant="ghost"
            onPress={() => router.back()}
            disabled={deleteAccount.isPending}
          />
        </View>
      }
    >
      {/* Flat like Wise's review screens: one notice line in the danger
          colour, then the details as a lede. No red panel. */}
      <View style={styles.notice}>
        <View style={styles.noticeLine}>
          <AppIcon name="alert" size={20} color={colors.danger} />
          <ThemedText style={styles.warningTitle}>Irreversible account closure</ThemedText>
        </View>
        <ThemedText style={styles.warningSub}>
          You'll be signed out on every device straight away. Please cancel any upcoming appointments first. We then erase your personal details within one month.
        </ThemedText>
      </View>

      {/* Statutory Retention Notice */}
      <Group title="How long we keep dental records">
        <Card style={styles.retentionCard}>
          <ThemedText style={styles.retentionText}>
            We must keep dental records for a period after your last treatment. Our privacy notice sets out how long; the draft periods are being reviewed by our legal adviser.
          </ThemedText>
          <ThemedText style={styles.retentionText}>
            Your login, contact details, saved cards, notifications and rewards are erased. Your dental records are kept, securely, until the retention period ends.
          </ThemedText>
        </Card>
      </Group>

      {/* Feedback / Reason */}
      <Group title="Reason for leaving (optional)">
        <Input
          placeholder="Help us improve our service..."
          value={reason}
          onChangeText={setReason}
          multiline
        />
      </Group>

      {/* Confirmation Input */}
      <Group title='Type "DELETE" to confirm'>
        <Input
          placeholder="DELETE"
          autoCapitalize="characters"
          value={confirmText}
          onChangeText={setConfirmText}
        />

        <Input
          label="Account password"
          placeholder="Verify account password"
          secureTextEntry
          value={password}
          onChangeText={setPassword}
        />
      </Group>
    </FormFrame>
  );
}

const styles = StyleSheet.create({
  actions: {
    gap: spacing.xxs,
  },
  group: { gap: spacing.sm, marginTop: spacing.lg },
  caption: {
    borderBottomColor: colors.separator,
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingBottom: spacing.xs,
  },
  retentionCard: {
    gap: spacing.sm,
    backgroundColor: "transparent",
    borderRadius: 0,
    padding: 0,
  },
  // Wise body under a caption: 16/24 in the label colour.
  retentionText: { fontSize: 16, lineHeight: 24, color: colors.label },
  notice: {
    gap: spacing.xs,
    marginTop: spacing.xs,
  },
  noticeLine: {
    alignItems: "center",
    flexDirection: "row",
    gap: spacing.xs,
  },
  // Wise lede 16/24.
  warningSub: { fontSize: 16, lineHeight: 24, color: colors.secondaryLabel },
  warningTitle: { fontSize: 16, lineHeight: 24, fontWeight: "600", color: colors.danger },
});

