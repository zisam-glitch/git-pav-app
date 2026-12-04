import { View, StyleSheet, Alert } from "react-native";
import * as Haptics from "expo-haptics";
import { Button, FormFrame, FormLoadError, FormLoading, ThemedText } from "@/components";
import { SessionItem, SessionData } from "@/components/settings/SessionItem";
import {
  useSessionsQuery,
  useRevokeSessionMutation,
  useRevokeAllOtherSessionsMutation,
} from "@/features/security/security-hooks";
import { colors, spacing } from "@/theme";

export default function SessionsScreen() {
  const { data: sessions, isLoading, isError, refetch } = useSessionsQuery();
  const revokeSession = useRevokeSessionMutation();
  const revokeAllOthers = useRevokeAllOtherSessionsMutation();

  // The server says which session is this device. Never guess: the newest one
  // is not always this device, and signing out "all others" would then sign
  // out the wrong ones.
  const displaySessions: SessionData[] = sessions ?? [];
  // Chime "My devices" lists this device first, then the others.
  const orderedSessions = [...displaySessions].sort((a, b) => Number(!!b.isCurrent) - Number(!!a.isCurrent));
  const currentKnown = displaySessions.some((s) => s.isCurrent);
  const hasOtherSessions = currentKnown && displaySessions.some((s) => !s.isCurrent);

  const handleRevokeSingle = (sessionId: string) => {
    Alert.alert(
      "Revoke Session?",
      "The selected device will be immediately signed out and must log in again.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Revoke",
          style: "destructive",
          onPress: async () => {
            try {
              await revokeSession.mutateAsync(sessionId);
              try {
                await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
              } catch {
                // optional
              }
              refetch();
            } catch {
              Alert.alert("Error", "Could not revoke session.");
            }
          },
        },
      ]
    );
  };

  const handleRevokeAllOthers = () => {
    Alert.alert(
      "Sign Out All Other Devices?",
      "This will revoke all active login tokens except for this current device.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Sign Out Other Devices",
          style: "destructive",
          onPress: async () => {
            try {
              await revokeAllOthers.mutateAsync(displaySessions);
              try {
                await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
              } catch {
                // optional
              }
              Alert.alert("Success", "All other active sessions have been signed out.");
              refetch();
            } catch {
              Alert.alert("Error", "Could not sign out other devices.");
            }
          },
        },
      ]
    );
  };

  if (isLoading) {
    return <FormFrame title="Active sessions"><FormLoading label="Loading your sessions" /></FormFrame>;
  }

  if (isError && sessions === undefined) {
    return (
      <FormFrame title="Active sessions">
        <FormLoadError message="We couldn't load your sessions. Check your connection and try again." onRetry={() => refetch()} />
      </FormFrame>
    );
  }

  // Layout after Chime "My devices" (Mobbin e7c503e7): large title and lede,
  // device rows split by hairlines with this device first, and the one
  // destructive action as a full-width pill pinned at the bottom.
  return (
    <FormFrame
      title="Active sessions"
      summary="These are devices and browsers that currently have an active refresh session to your Pav Dental health record."
      footer={
        hasOtherSessions ? (
          <Button
            title={revokeAllOthers.isPending ? "Signing out others..." : "Sign out all other devices"}
            variant="destructive"
            onPress={handleRevokeAllOthers}
            disabled={revokeAllOthers.isPending}
          />
        ) : undefined
      }
    >
      <View style={styles.list}>
        {orderedSessions.length === 0 ? (
          <ThemedText style={styles.muted}>No active device sessions found.</ThemedText>
        ) : (
          orderedSessions.map((session, i) => (
            <View key={session.id}>
              <SessionItem
                session={session}
                onRevoke={handleRevokeSingle}
                isRevoking={revokeSession.isPending}
              />
              {i < orderedSessions.length - 1 ? <View style={styles.divider} /> : null}
            </View>
          ))
        )}
      </View>
    </FormFrame>
  );
}

const styles = StyleSheet.create({
  list: { marginTop: spacing.lg },
  // Hairline between devices, inset to the text column past the 48pt circle.
  divider: { backgroundColor: colors.separator, height: StyleSheet.hairlineWidth, marginLeft: 60 },
  muted: { fontSize: 14, lineHeight: 20, color: colors.secondaryLabel },
});
