import { useState, useEffect } from "react";
import { View, StyleSheet, ScrollView, Alert } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  ThemedText,
  Badge,
  Button,
  ErrorState,
  Skeleton,
  IconButton,
  IconTile,
  ListRow,
  ToggleSwitch,
  ConfirmSheet,
  bottomSpace,
} from "@/components";
import { colors, spacing, radius, sizes } from "@/theme";
import {
  fetchCurrentShift,
  startShift,
  endShift,
  pauseShift,
  resumeShift,
} from "@/features/van/van-api";
import { useOperatorLocation } from "@/features/van/use-operator-location";
import { useScreenPollInterval } from "@/lib/app-focus";
import { toLabel } from "@/lib/text";
import type { VanServiceRequest } from "@/features/van/van-types";

/** Initials of a patient, or "P" when the request has no name yet. */
function initialsFor(stop: VanServiceRequest): string {
  const letters = [stop.patient?.firstName, stop.patient?.lastName]
    .filter(Boolean)
    .map((part) => (part as string)[0]?.toUpperCase())
    .join("");
  return letters || "P";
}

/** 48pt outlined circle with initials: the Wise list-row leading mark. Decorative. */
function InitialCircle({ text }: { text: string }) {
  return (
    <View
      style={styles.initialCircle}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <ThemedText variant="headline" style={styles.initialText}>
        {text}
      </ThemedText>
    </View>
  );
}

export default function OperatorShiftScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const [gpsActive, setGpsActive] = useState(false);
  const pollInterval = useScreenPollInterval(10000);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["operator-shift"],
    queryFn: fetchCurrentShift,
    refetchInterval: pollInterval,
  });

  const shift = data?.shift;
  const van = data?.van;
  const queue = data?.queue ?? [];
  const incoming = data?.incoming ?? [];
  const isOnline = shift?.status === "online";
  const isPaused = shift?.status === "paused";
  const isOnShift = isOnline || isPaused;

  // Real device GPS: watches position while on shift and pings the backend,
  // so patient-side ETAs and live tracking use the van's true location.
  // (Replaces the earlier mock drift loop.)
  const {
    fix,
    error: gpsError,
    gpsActive: gpsHookActive,
    needsBackgroundDisclosure,
    acceptBackgroundDisclosure,
    declineBackgroundDisclosure,
  } = useOperatorLocation({ enabled: isOnShift });

  // Keep the existing state flag in sync with the hook (existing UI reads it).
  useEffect(() => {
    setGpsActive(gpsHookActive);
  }, [gpsHookActive]);

  const startMutation = useMutation({
    // With no GPS fix yet, start without a position instead of inventing one: the server
    // simply has none for the van until the first real ping arrives.
    mutationFn: () => startShift(fix ?? undefined),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["operator-shift"] });
      Alert.alert("Shift Started", "Your van is now online and accepting requests.");
    },
    onError: (err: Error) => {
      Alert.alert("Could Not Start Shift", err.message || "Failed to start shift");
    },
  });

  const endMutation = useMutation({
    mutationFn: endShift,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["operator-shift"] });
      Alert.alert("Shift Ended", "Your van is now offline.");
    },
    onError: (err: Error) => {
      Alert.alert("Cannot End Shift", err.message || "Failed to end shift");
    },
  });

  const pauseMutation = useMutation({
    mutationFn: pauseShift,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["operator-shift"] }),
  });

  const resumeMutation = useMutation({
    mutationFn: resumeShift,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["operator-shift"] }),
  });

  const handleToggleShift = (value: boolean) => {
    if (value) {
      startMutation.mutate();
    } else {
      if (queue.length > 0) {
        Alert.alert(
          "Open Stops in Queue",
          `You have ${queue.length} stop(s) in progress. Complete or cancel them before ending your shift.`,
          [{ text: "OK" }]
        );
        return;
      }
      Alert.alert(
        "End Shift",
        "Are you sure you want to end your shift and take the van offline?",
        [
          { text: "Cancel", style: "cancel" },
          { text: "End Shift", style: "destructive", onPress: () => endMutation.mutate() },
        ]
      );
    }
  };

  const getStatusBadge = () => {
    if (isOnline) return <Badge label="Online · accepting" variant="success" />;
    if (isPaused) return <Badge label="Paused · not accepting" variant="warning" />;
    return <Badge label="Offline" variant="default" />;
  };

  if (isLoading) {
    return (
      <View style={styles.container}>
        <View style={styles.content}>
          <Skeleton height={120} />
          <Skeleton height={76} />
        </View>
      </View>
    );
  }

  if (isError && data === undefined) {
    return (
      <View style={styles.container}>
        <ErrorState
          message="We couldn't load your shift. Check your connection and try again."
          onRetry={() => refetch()}
        />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.titleRow}>
          <ThemedText variant="largeTitle" accessibilityRole="header" style={styles.pageTitle}>
            Dispatch
          </ThemedText>
          <IconButton
            icon="profile"
            variant="soft"
            label="Settings and sign out"
            onPress={() => router.push("/(operator)/operator-settings" as never)}
          />
        </View>

        {/* Shift summary as flat rows, like a courier app's current shift:
            the van with its status, then the on-shift switch, hairlines between. */}
        <View style={styles.summaryPanel}>
          <View style={styles.vanRow}>
            <IconTile icon="truck" />
            <View style={styles.summaryText}>
              <ThemedText variant="headline" style={styles.vanTitle}>
                {van?.name ?? "Van dispatch"}
              </ThemedText>
              {van?.registrationPlate && (
                <ThemedText variant="footnote" style={styles.plate}>
                  {van.registrationPlate}
                </ThemedText>
              )}
              <View style={styles.badgeRow}>
                {getStatusBadge()}
                {gpsActive && <Badge label="GPS active" variant="info" />}
              </View>
            </View>
          </View>
          {gpsError ? (
            <ThemedText variant="footnote" style={styles.gpsWarning}>
              {gpsError}
            </ThemedText>
          ) : null}
          <View style={styles.panelDivider} />
          <ToggleSwitch
            icon={<IconTile icon="clock" />}
            label="On shift"
            value={isOnShift}
            onValueChange={handleToggleShift}
            disabled={startMutation.isPending || endMutation.isPending}
          />
          {/* Pause / Resume Controls (only when on shift) */}
          {isOnShift &&
            (isOnline ? (
              <Button
                title="Pause new requests (busy)"
                variant="secondary"
                size="md"
                loading={pauseMutation.isPending}
                onPress={() => pauseMutation.mutate()}
              />
            ) : (
              <Button
                title="Resume accepting requests"
                variant="primary"
                size="md"
                loading={resumeMutation.isPending}
                onPress={() => resumeMutation.mutate()}
              />
            ))}
        </View>

        {/* Incoming requests: flat rows, each opens the incoming list */}
        {incoming.length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <ThemedText variant="title" accessibilityRole="header" style={styles.sectionTitle}>
                Incoming
              </ThemedText>
              <Button
                title="Review"
                arrow
                variant="ghost"
                size="sm"
                onPress={() => router.push("/(operator)/incoming" as never)}
              />
            </View>
            <ThemedText variant="body" style={styles.lede}>
              {incoming.length} new request{incoming.length > 1 ? "s" : ""}
            </ThemedText>
            <View>
              {incoming.map((req) => {
                const name = `${req.patient?.firstName ?? "Patient"} ${req.patient?.lastName ?? ""}`.trim();
                const eta = req.etaSecondsSnapshot ? `~${Math.round(req.etaSecondsSnapshot / 60)} min` : null;
                return (
                  <ListRow
                    key={req.id}
                    inset="flush"
                    title={name}
                    subtitle={[req.service?.name, eta].filter(Boolean).join(" · ") || undefined}
                    left={<InitialCircle text={initialsFor(req)} />}
                    chevron
                    onPress={() => router.push("/(operator)/incoming" as never)}
                  />
                );
              })}
            </View>
          </View>
        )}

        {/* Live Queue Summary */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <ThemedText variant="title" accessibilityRole="header" style={styles.sectionTitle}>
              Live queue ({queue.length} stop{queue.length !== 1 ? "s" : ""})
            </ThemedText>
            {queue.length > 0 && (
              <Button
                title="Full queue"
                arrow
                variant="ghost"
                size="sm"
                onPress={() => router.push("/(operator)/route" as never)}
              />
            )}
          </View>

          {queue.length === 0 ? (
            <View style={styles.emptyBlock}>
              <ThemedText variant="headline" style={styles.emptyTitle}>
                {isOnShift ? "Queue is empty" : "Shift is offline"}
              </ThemedText>
              <ThemedText variant="body" style={styles.lede}>
                {isOnShift
                  ? "Waiting for incoming patient requests in your coverage area. Keep the app open."
                  : "Toggle the switch above to start your shift and put this van online."}
              </ThemedText>
            </View>
          ) : (
            <View>
              {queue.slice(0, 3).map((stop, idx) => {
                const name = `${stop.patient?.firstName ?? ""} ${stop.patient?.lastName ?? ""}`.trim() || "Patient";
                const address = [stop.accessDetails?.addressLine1, stop.accessDetails?.postcode]
                  .filter(Boolean)
                  .join(", ");
                // Kept short enough to read in the row: what the visit is for is on the route screen.
                const subtitle = [
                  `Stop ${idx + 1}`,
                  stop.etaLabel ?? toLabel(stop.phase),
                  address,
                ]
                  .filter(Boolean)
                  .join(" · ");
                return (
                  <ListRow
                    key={stop.id}
                    inset="flush"
                    title={name}
                    subtitle={subtitle}
                    left={<InitialCircle text={initialsFor(stop)} />}
                    chevron
                    onPress={() => router.push("/(operator)/route" as never)}
                  />
                );
              })}
            </View>
          )}
        </View>
      </ScrollView>

      {/* One primary pill at the bottom (Wise); incoming is reached from its section above */}
      <View style={[styles.footer, { paddingBottom: bottomSpace(insets.bottom, spacing.md) }]}>
        <Button
          title="View live queue route"
          arrow
          variant="primary"
          size="lg"
          onPress={() => router.push("/(operator)/route" as never)}
        />
      </View>

      {/* Google Play: explain background location before Android asks for it */}
      {needsBackgroundDisclosure ? (
        <ConfirmSheet
          title="Share the van's location during your shift?"
          message="Pav Dental collects this phone's location to show today's patients where the van is and when it will arrive, even when the app is closed or not in use. It starts with your shift and stops when you end it. If you choose Not now, the van's location is only shared while the app is open."
          confirmLabel="Continue"
          cancelLabel="Not now"
          onConfirm={() => void acceptBackgroundDisclosure()}
          onCancel={declineBackgroundDisclosure}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  badgeRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.xs,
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
  emptyBlock: {
    gap: spacing.xxs,
    paddingVertical: spacing.xs,
  },
  emptyTitle: {
    color: colors.label,
  },
  footer: {
    backgroundColor: colors.background,
    gap: spacing.sm,
    paddingHorizontal: spacing.gutter,
    paddingTop: spacing.sm,
  },
  gpsWarning: {
    color: colors.warning,
  },
  initialCircle: {
    alignItems: "center",
    backgroundColor: colors.background,
    borderColor: colors.separator,
    borderRadius: radius.full,
    borderWidth: 1,
    height: sizes.iconTile,
    justifyContent: "center",
    width: sizes.iconTile,
  },
  initialText: {
    color: colors.label,
  },
  lede: {
    color: colors.secondaryLabel,
    fontSize: 16,
    lineHeight: 24,
  },
  pageTitle: { flex: 1, fontSize: 32, lineHeight: 38 },
  panelDivider: {
    backgroundColor: colors.separator,
    height: StyleSheet.hairlineWidth,
  },
  plate: {
    color: colors.secondaryLabel,
  },
  section: {
    gap: spacing.xxs,
  },
  sectionHeader: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
  },
  sectionTitle: {
    flex: 1,
    fontSize: 22,
    fontWeight: "600",
    lineHeight: 28,
  },
  // No grey card: flat rows on the canvas, closed by a hairline.
  summaryPanel: {
    borderBottomColor: colors.separator,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: spacing.xs,
    paddingBottom: spacing.md,
  },
  summaryText: {
    flex: 1,
    gap: spacing.xxs,
  },
  vanRow: {
    alignItems: "flex-start",
    flexDirection: "row",
    gap: spacing.md,
    minHeight: sizes.row,
    paddingVertical: spacing.sm,
  },
  titleRow: { alignItems: "center", flexDirection: "row", justifyContent: "space-between" },
  vanTitle: {
    color: colors.label,
  },
});
