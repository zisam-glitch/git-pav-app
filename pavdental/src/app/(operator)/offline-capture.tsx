import { useState, useEffect, useCallback } from "react";
import { View, StyleSheet, ScrollView, Alert } from "react-native";
import { useRouter, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ThemedText, Input, Button, Badge, AppIcon } from "@/components";
import { colors, spacing, radius, sizes } from "@/theme";
import { useCurrentUser } from "@/features/auth/auth-store";
import { flushOfflineNotes, queueOfflineNote, sendVisitNote } from "@/features/van/offline-notes";
import { reportCaughtError } from "@/lib/caught-errors";

export default function OfflineCaptureScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const currentUser = useCurrentUser();
  const params = useLocalSearchParams<{
    stopId?: string;
    patientName?: string;
    procedure?: string;
  }>();

  const patientName = params.patientName || "this patient";
  const clinicianName = currentUser?.firstName
    ? `Dr. ${currentUser.firstName} ${currentUser.lastName}`
    : "Clinician";

  const [clinicalNotes, setClinicalNotes] = useState("");
  const [isSyncing, setIsSyncing] = useState(false);
  const [isSavedOffline, setIsSavedOffline] = useState(false);
  const [queuedCount, setQueuedCount] = useState(0);

  const refreshQueued = useCallback(async () => {
    setQueuedCount(await flushOfflineNotes());
  }, []);

  useEffect(() => {
    void refreshQueued();
  }, [refreshQueued]);

  const handleSaveAndSync = async () => {
    if (!clinicalNotes.trim()) {
      Alert.alert("Missing Notes", "Please enter clinical notes before completing the visit.");
      return;
    }

    if (!params.stopId) {
      Alert.alert("Missing Stop ID", "Cannot complete visit without a valid stop ID.");
      return;
    }

    setIsSyncing(true);
    const notes = clinicalNotes.trim();
    let res: Response | null = null;
    try {
      res = await sendVisitNote({ stopId: params.stopId, notes });
    } catch (err) {
      // No connection: queued below.
      reportCaughtError(err, "offline-capture sendVisitNote");
    }
    try {
      if (res?.ok) {
        void refreshQueued();
        setIsSavedOffline(true);
        router.replace("/(operator)/route" as never);
        return;
      }
      // The server answered but refused (for example the visit was already
      // completed or cancelled): say so instead of queueing it.
      if (res && res.status >= 400 && res.status < 500 && res.status !== 401 && res.status !== 408 && res.status !== 429) {
        const err: unknown = await res.json().catch(() => ({}));
        const errObj = err && typeof err === "object" ? (err as { message?: string; error?: string }) : {};
        Alert.alert(
          "Couldn't complete the visit",
          errObj.message || errObj.error || "The visit couldn't be completed. Check the stop and try again."
        );
        return;
      }
      if (!currentUser) return;
      const count = await queueOfflineNote({
        stopId: params.stopId,
        notes,
        queuedAt: new Date().toISOString(),
        userId: currentUser.id,
      });
      setQueuedCount(count);
      setIsSavedOffline(true);
      Alert.alert(
        "Saved on this phone",
        "We couldn't reach the server. Your note is stored securely on this phone and will be sent automatically when you're back online.",
        [{ text: "OK", onPress: () => router.replace("/(operator)/route" as never) }]
      );
    } finally {
      setIsSyncing(false);
    }
  };

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <ThemedText variant="largeTitle" accessibilityRole="header" style={styles.title}>
            Clinical note & discharge
          </ThemedText>
          <ThemedText variant="body" style={styles.subtitle}>
            Logged by {clinicianName} for {patientName}.
          </ThemedText>
        </View>

        {/* Offline sync status: a flat Wise row, not a banner */}
        <View style={styles.syncRow}>
          <View
            style={styles.syncCircle}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
          >
            <AppIcon
              name={queuedCount > 0 ? "clock" : "checkCircle"}
              size={sizes.iconTile / 2}
              color={colors.label}
            />
          </View>
          <ThemedText variant="footnote" style={styles.syncText}>
            {queuedCount > 0
              ? `${queuedCount} ${queuedCount === 1 ? "note" : "notes"} waiting to send · sends when you're online`
              : "Notes are sent as soon as you save them"}
          </ThemedText>
          <Badge
            label={queuedCount > 0 ? `${queuedCount} waiting` : "All sent"}
            variant={queuedCount > 0 ? "warning" : "success"}
          />
        </View>

        {/* Clinical Note Capture */}
        <Input
          label="Clinical consultation & treatment notes"
          multiline
          numberOfLines={6}
          placeholder="Enter examination findings, procedures performed, and any recommendations..."
          value={clinicalNotes}
          onChangeText={setClinicalNotes}
          containerStyle={styles.notesContainer}
        />

        {isSavedOffline ? (
          <View style={styles.successBanner}>
            <AppIcon name="checkCircle" size={16} color={colors.success} />
            <ThemedText variant="footnote" style={styles.successText}>
              Note saved. Returning to your route…
            </ThemedText>
          </View>
        ) : null}
      </ScrollView>

      {/* Footer */}
      <View style={[styles.footer, { paddingBottom: Math.max(spacing.md, insets.bottom) }]}>
        <Button
          title={isSyncing ? "Saving..." : "Save note & complete visit"}
          size="lg"
          loading={isSyncing}
          onPress={handleSaveAndSync}
        />
      </View>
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
    paddingBottom: spacing.xxl,
  },
  footer: {
    backgroundColor: colors.background,
    paddingHorizontal: spacing.gutter,
    paddingTop: spacing.sm,
  },
  header: {
    gap: spacing.xs,
  },
  notesContainer: {
    minHeight: 140,
  },
  subtitle: {
    color: colors.secondaryLabel,
    fontSize: 16,
    lineHeight: 24,
  },
  successBanner: {
    alignItems: "center",
    backgroundColor: colors.successSubtle,
    borderCurve: "continuous",
    borderRadius: radius.lg,
    flexDirection: "row",
    gap: spacing.xs,
    padding: spacing.sm,
  },
  successText: {
    color: colors.success,
    fontWeight: "600",
  },
  syncCircle: {
    alignItems: "center",
    backgroundColor: colors.background,
    borderColor: colors.separator,
    borderRadius: radius.full,
    borderWidth: 1,
    height: sizes.iconTile,
    justifyContent: "center",
    width: sizes.iconTile,
  },
  syncRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: spacing.md,
    minHeight: sizes.row,
  },
  syncText: {
    color: colors.secondaryLabel,
    flex: 1,
  },
  title: {
    color: colors.label,
    fontSize: 32,
    lineHeight: 38,
  },
});
