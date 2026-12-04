import React from "react";
import { View, StyleSheet, ScrollView, Alert } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { ThemedText, Badge, Button, ErrorState, Skeleton, IconButton, AppIcon } from "@/components";
import { colors, spacing, radius, sizes } from "@/theme";
import {
  fetchCurrentShift,
  updatePhase,
  optimizeRoute,
  reorderQueue,
  recordContactAttempt,
  cantMakeVisit,
  VAN_CANCEL_REASONS,
  type VanCancelReason,
} from "@/features/van/van-api";
import { VanServiceRequest, VanStopPhase } from "@/features/van/van-types";
import { openDrivingDirections } from "@/features/van/nav-links";
import { useOperatorLocation } from "@/features/van/use-operator-location";
import { useAuthStore } from "@/features/auth/auth-store";
import { onSiteWaitLabel } from "@/features/van/live-track-actions";
import { isOfflinePhaseError } from "@/features/van/offline-phase-queue";
import { queueOfflinePhaseChange } from "@/features/van/offline-phases";
import { queryKeys } from "@/lib/query-keys";
import { activePollInterval, useScreenIsActive } from "@/lib/app-focus";
import { toLabel } from "@/lib/text";

export default function OperatorRouteScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const isScreenActive = useScreenIsActive();

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: queryKeys.van.operatorShift(),
    queryFn: fetchCurrentShift,
    refetchInterval: activePollInterval(isScreenActive, true, 10000),
  });

  const shift = data?.shift;
  const van = data?.van;
  const queue: VanServiceRequest[] = data?.queue ?? [];
  const hasOnSiteTimer = queue.some((s) => s.phase === "on_site" && Boolean(s.arrivedAt));
  const [nowMs, setNowMs] = React.useState(() => Date.now());

  React.useEffect(() => {
    if (!hasOnSiteTimer) return undefined;
    setNowMs(Date.now());
    if (!isScreenActive) return undefined;
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, [hasOnSiteTimer, isScreenActive]);

  // Real device GPS: keeps the backend's live position current (patient ETAs)
  // and origin-anchors turn-by-turn links. Falls back to the van's last
  // reported position when the device has no fix yet.
  const isOnShift = shift?.status === "online" || shift?.status === "paused";
  const { fix, error: gpsError, gpsActive } = useOperatorLocation({ enabled: isOnShift });

  const handleNavigate = (stop: VanServiceRequest, patientName: string) => {
    const destination = {
      lat: stop.patientLat,
      lng: stop.patientLng,
    };
    const label = `${patientName} — ${stop.accessDetails?.addressLine1 ?? "stop"}`;
    // Origin: live device fix if available, else the van's last reported fix.
    const origin =
      fix ?? (shift?.lastLat != null && shift?.lastLng != null
        ? { lat: shift.lastLat, lng: shift.lastLng }
        : undefined);

    openDrivingDirections(destination, label, origin).catch((err: unknown) => {
      Alert.alert("Navigation Failed", err instanceof Error ? err.message : "Could not open maps.");
    });
  };

  const phaseMutation = useMutation({
    mutationFn: async ({ id, phase }: { id: string; phase: VanStopPhase | "no_show" }) => {
      try {
        await updatePhase(id, phase);
        return { queued: false };
      } catch (err) {
        const userId = useAuthStore.getState().user?.id;
        if (userId && isOfflinePhaseError(err)) {
          await queueOfflinePhaseChange({
            stopId: id,
            phase,
            queuedAt: new Date().toISOString(),
            userId,
          });
          return { queued: true };
        }
        throw err;
      }
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.van.operatorShift() });
      if (result.queued) {
        Alert.alert(
          "Saved offline",
          "No signal right now — this step is queued and will send automatically when you're back online.",
        );
      }
    },
    onError: (err: Error) => {
      Alert.alert("Phase Update Failed", err.message || "Could not update stop phase");
    },
  });

  // Crew cannot make a visit: cancels with a full refund and notifies the patient (N4).
  const cantMakeMutation = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: VanCancelReason }) => cantMakeVisit(id, reason),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.van.operatorShift() });
      Alert.alert("Visit Cancelled", "The patient has been notified and their deposit will be refunded in full.");
    },
    onError: (err: Error) => {
      Alert.alert("Could Not Cancel", err.message || "Could not cancel this visit");
    },
  });

  // Before a no-show: one message and one call attempt, and a wait on site.
  const contactMutation = useMutation({
    mutationFn: ({ id, kind }: { id: string; kind: "message" | "call" }) => recordContactAttempt(id, kind),
    onSuccess: (result, { kind }) => {
      const done = kind === "message" ? "The patient has been sent a message." : "Call attempt recorded.";
      const left: string[] = [];
      if (!result.recorded.includes("message")) left.push("message the patient");
      if (!result.recorded.includes("call")) left.push("try to call the patient");
      if (result.waitMinutesLeft > 0) left.push(`wait ${result.waitMinutesLeft} more minute${result.waitMinutesLeft === 1 ? "" : "s"}`);
      Alert.alert(
        "Recorded",
        result.noShowAllowed ? `${done} You can now mark a no-show.` : `${done} Before marking a no-show: ${left.join(", ")}.`
      );
    },
    onError: (err: Error) => {
      Alert.alert("Not Recorded", err.message || "Could not record the contact attempt");
    },
  });

  // Server-side minimum-driving-time ordering (routing matrix). In-progress
  // stops are pinned server-side; only queued stops are sequenced.
  const optimizeMutation = useMutation({
    mutationFn: optimizeRoute,
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.van.operatorShift() });
      Alert.alert(
        result.blocked ? "Order kept" : result.reordered > 0 ? "Route Optimized" : "Already Optimal",
        result.message
      );
    },
    onError: (err: Error) => {
      Alert.alert("Optimization Failed", err.message || "Could not optimize the route");
    },
  });

  // Manual reorder: move a queued stop up/down. Only queued (not yet
  // started) stops are movable — in-progress stops are pinned.
  const reorderMutation = useMutation({
    mutationFn: reorderQueue,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.van.operatorShift() });
    },
    onError: (err: Error) => {
      Alert.alert("Reorder Failed", err.message || "Could not reorder the queue");
      queryClient.invalidateQueries({ queryKey: queryKeys.van.operatorShift() });
    },
  });

  const moveStop = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= queue.length) return;
    // Both positions must hold movable (queued-phase) stops — the server
    // enforces this too; the check keeps the buttons honest in the UI.
    if (queue[index].phase !== "queued" || queue[target].phase !== "queued") return;

    // The server validates the payload as a permutation of the QUEUED stops
    // only (in-progress stops are pinned server-side), so the payload must
    // contain just the queued subset — sending in-progress ids 409s.
    const queued = queue.filter((s) => s.phase === "queued");
    const ids = queued.map((s) => s.id);
    const from = ids.indexOf(queue[index].id);
    const to = ids.indexOf(queue[target].id);
    [ids[from], ids[to]] = [ids[to], ids[from]];
    reorderMutation.mutate(ids);
  };

  const getPhaseBadge = (phase: VanStopPhase) => {
    switch (phase) {
      case "en_route":
        return <Badge label="En route" variant="info" />;
      case "on_site":
        return <Badge label="On site" variant="warning" />;
      case "in_treatment":
        return <Badge label="In treatment" variant="success" />;
      default:
        return <Badge label="Queued" variant="default" />;
    }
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
          message="We couldn't load your route. Check your connection and try again."
          onRetry={() => refetch()}
        />
      </View>
    );
  }

  const queuedCount = queue.filter((s) => s.phase === "queued").length;
  const nameOf = (s: VanServiceRequest) => `${s.patient?.firstName ?? "Patient"} ${s.patient?.lastName ?? ""}`.trim();
  const addressOf = (s: VanServiceRequest) => `${s.accessDetails?.addressLine1}, ${s.accessDetails?.postcode}`;
  const current = queue[0];

  // Reorder arrows for queued stops; in-progress stops are pinned.
  const renderReorder = (s: VanServiceRequest, index: number, vertical: boolean) =>
    s.phase === "queued" ? (
      <View style={vertical ? styles.reorderColumn : styles.reorderRow}>
        <IconButton
          icon="arrowUp"
          label={`Move stop ${index + 1} up`}
          variant="soft"
          size={18}
          disabled={index === 0 || reorderMutation.isPending}
          onPress={() => moveStop(index, -1)}
        />
        <IconButton
          icon="arrowDown"
          label={`Move stop ${index + 1} down`}
          variant="soft"
          size={18}
          disabled={index === queue.length - 1 || reorderMutation.isPending}
          onPress={() => moveStop(index, 1)}
        />
      </View>
    ) : (
      <ThemedText variant="footnote" style={styles.pinnedLabel}>
        Pinned
      </ThemedText>
    );

  // The current stop's next phase: the one primary pill, pinned to the bottom.
  const renderPhaseAction = (s: VanServiceRequest, patientName: string) => {
    if (s.phase === "queued") {
      return (
        <Button
          title="Start driving (en route)"
          arrow
          size="lg"
          loading={phaseMutation.isPending}
          onPress={() => phaseMutation.mutate({ id: s.id, phase: "en_route" })}
        />
      );
    }
    if (s.phase === "en_route") {
      return (
        <Button
          title="Arrived on site"
          arrow
          size="lg"
          loading={phaseMutation.isPending}
          onPress={() => phaseMutation.mutate({ id: s.id, phase: "on_site" })}
        />
      );
    }
    if (s.phase === "on_site") {
      return (
        <Button
          title="Start treatment"
          arrow
          size="lg"
          variant="primary"
          loading={phaseMutation.isPending}
          onPress={() => phaseMutation.mutate({ id: s.id, phase: "in_treatment" })}
        />
      );
    }
    if (s.phase === "in_treatment") {
      return (
        <Button
          title="Complete visit & add notes"
          arrow
          size="lg"
          onPress={() =>
            router.push({
              pathname: "/(operator)/offline-capture",
              params: {
                stopId: s.id,
                patientName,
                procedure: s.service?.name,
              },
            } as never)
          }
        />
      );
    }
    return null;
  };

  const renderCurrentStop = (s: VanServiceRequest) => {
    const patientName = nameOf(s);
    return (
      <View key={s.id} style={styles.currentPanel}>
        <View style={styles.stopTop}>
          <View style={styles.stopBadgeRow}>
            {/* Driver-app stop header: a coloured dot, then the stop number. */}
            <View style={styles.stopDot} />
            <ThemedText variant="headline" style={styles.stopNum}>
              Stop 1
            </ThemedText>
            {renderReorder(s, 0, false)}
          </View>
          {getPhaseBadge(s.phase)}
        </View>

        <View style={styles.patientInfo}>
          <ThemedText variant="title" style={styles.currentName}>
            {patientName}
          </ThemedText>
          <ThemedText variant="footnote" style={styles.secondary}>
            {addressOf(s)}
          </ThemedText>
          <ThemedText variant="footnote" style={styles.secondary}>
            Parking: {s.accessDetails?.parkingType?.replace("_", " ")}
            {s.accessDetails?.gateCode ? ` · Gate: ${s.accessDetails.gateCode}` : ""}
          </ThemedText>
          <ThemedText variant="footnote" style={styles.procedure}>
            {s.service?.name} ({s.service?.durationMinutes ?? 45}m block)
          </ThemedText>
        </View>

        {/* Turn-by-turn: hands off to the native maps app */}
        <Button
          title="Navigate with maps"
          arrow
          size="md"
          variant="secondary"
          onPress={() => handleNavigate(s, patientName)}
        />

        <View style={styles.actionRow}>
          {s.phase === "on_site" && (() => {
            const wait = onSiteWaitLabel(s.arrivedAt, nowMs);
            return (
              <>
                {wait ? (
                  <ThemedText
                    variant="footnote"
                    style={wait.ready ? styles.procedure : styles.gpsWarningText}
                  >
                    {wait.label}
                  </ThemedText>
                ) : null}
                <Button
                  title="Patient not here: send a message"
                  size="sm"
                  variant="ghost"
                  loading={contactMutation.isPending}
                  onPress={() => contactMutation.mutate({ id: s.id, kind: "message" })}
                />
                <Button
                  title="I tried calling the patient"
                  size="sm"
                  variant="ghost"
                  loading={contactMutation.isPending}
                  onPress={() => contactMutation.mutate({ id: s.id, kind: "call" })}
                />
              </>
            );
          })()}
          {/* Driver-app action strip: the stop's exits side by side, a hairline between them. */}
          <View style={styles.splitRow}>
            <View style={styles.splitCell}>
              <Button
                title="Mark no-show"
                size="sm"
                variant="ghost"
                onPress={() => {
                  Alert.alert(
                    "Mark No-Show",
                    `Mark ${patientName} as no-show? This will remove them from the queue.`,
                    [
                      { text: "Cancel", style: "cancel" },
                      {
                        text: "Confirm No-Show",
                        style: "destructive",
                        onPress: () =>
                          phaseMutation.mutate({ id: s.id, phase: "no_show" }),
                      },
                    ]
                  );
                }}
              />
            </View>
            {s.phase !== "in_treatment" && (
              <View style={[styles.splitCell, styles.splitCellDivider]}>
                <Button
                  title="Can't make this visit"
                  size="sm"
                  variant="ghost"
                  loading={cantMakeMutation.isPending}
                  onPress={() => {
                    Alert.alert(
                      "Can't make this visit",
                      `Cancel ${patientName}'s visit? They will be notified and refunded in full.`,
                      [
                        ...VAN_CANCEL_REASONS.map((r) => ({
                          text: r.label,
                          onPress: () => cantMakeMutation.mutate({ id: s.id, reason: r.value }),
                        })),
                        { text: "Keep visit", style: "cancel" as const },
                      ]
                    );
                  }}
                />
              </View>
            )}
          </View>
        </View>
      </View>
    );
  };

  // Later stops: flat Wise rows (numbered circle, name, address, details).
  const renderLaterStop = (s: VanServiceRequest, index: number) => {
    const patientName = nameOf(s);
    return (
      <View key={s.id} style={[styles.stopRow, index > 1 && styles.stopRowDivider]}>
        <View
          style={styles.numberCircle}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          <ThemedText variant="headline" style={styles.numberText}>
            {index + 1}
          </ThemedText>
        </View>
        <View style={styles.stopText}>
          <ThemedText variant="footnote" style={styles.secondary}>
            Stop {index + 1}
          </ThemedText>
          <ThemedText variant="headline" style={styles.name}>
            {patientName}
          </ThemedText>
          <ThemedText variant="footnote" style={styles.secondary}>
            {addressOf(s)}
          </ThemedText>
          <ThemedText variant="footnote" style={styles.secondary}>
            Parking: {s.accessDetails?.parkingType?.replace("_", " ")}
            {s.accessDetails?.gateCode ? ` · Gate: ${s.accessDetails.gateCode}` : ""}
          </ThemedText>
          <ThemedText variant="footnote" style={styles.procedure}>
            {s.service?.name} ({s.service?.durationMinutes ?? 45}m block)
          </ThemedText>
          <View style={styles.rowMeta}>
            {getPhaseBadge(s.phase)}
            <Button
              title="Navigate with maps"
              arrow
              size="sm"
              variant="secondary"
              onPress={() => handleNavigate(s, patientName)}
            />
          </View>
        </View>
        {renderReorder(s, index, true)}
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <View style={styles.titleRow}>
            <ThemedText variant="largeTitle" accessibilityRole="header" style={styles.title}>
              Live queue ({queue.length} stop{queue.length !== 1 ? "s" : ""})
            </ThemedText>
            {queuedCount > 1 ? (
              <Button
                title="Optimize"
                size="sm"
                variant="secondary"
                loading={optimizeMutation.isPending}
                onPress={() => optimizeMutation.mutate()}
              />
            ) : null}
          </View>
          <View style={styles.vanBadgeRow}>
            <Badge label={van?.name ?? "Live dispatch"} variant="info" />
            <ThemedText variant="footnote" style={styles.secondary}>
              Status: {shift?.status ? toLabel(shift.status) : "Offline"}
            </ThemedText>
            {isOnShift ? (
              <Badge
                label={gpsActive ? "GPS live" : "Waiting for GPS"}
                variant={gpsActive ? "success" : "default"}
              />
            ) : null}
          </View>
          {queuedCount > 1 ? (
            <ThemedText variant="body" style={styles.lede}>
              Tip: Optimize sequences the remaining stops for minimum driving time. You can also drag stops with the arrows.
            </ThemedText>
          ) : null}
          {gpsError ? (
            <ThemedText variant="footnote" style={styles.gpsWarningText}>
              {gpsError}
            </ThemedText>
          ) : null}
        </View>

        {queue.length === 0 ? (
          <View style={styles.emptyBlock}>
            <ThemedText variant="headline" style={styles.emptyTitle}>
              No stops in queue
            </ThemedText>
            <ThemedText variant="body" style={styles.lede}>
              Accepted requests will appear here in delivery order.
            </ThemedText>
            <Button
              title="Go to shift console"
              variant="secondary"
              size="lg"
              style={styles.emptyButton}
              onPress={() => router.push("/(operator)/shift" as never)}
            />
          </View>
        ) : (
          <>
            {renderCurrentStop(queue[0])}
            {queue.length > 1 ? (
              <View style={styles.section}>
                <ThemedText variant="title" accessibilityRole="header" style={styles.sectionTitle}>
                  Up next
                </ThemedText>
                <View>{queue.slice(1).map((s, i) => renderLaterStop(s, i + 1))}</View>
              </View>
            ) : null}
          </>
        )}

        {/* Portal Role Switcher for Simulator Verification (development opt-in only) */}
        {__DEV__ && process.env.EXPO_PUBLIC_ENABLE_ROLE_SWITCHER === "true" ? (
          <View style={styles.roleSection}>
            <ThemedText variant="footnote" style={styles.roleHint}>
              Switch mobile portal (Demo Verification)
            </ThemedText>
            <View style={styles.roleBtnRow}>
              <Button
                title="Patient portal"
                icon={<AppIcon name="arrowLeft" size={16} color={colors.ink} />}
                variant="secondary"
                size="sm"
                onPress={() => {
                  useAuthStore.getState().updateUser({
                    role: "patient",
                    email: "patient@example.test",
                    firstName: "Test",
                    lastName: "Patient",
                  });
                  router.replace("/(patient)/(tabs)/home" as never);
                }}
              />
              <Button
                title="Clinician portal"
                arrow
                variant="secondary"
                size="sm"
                onPress={() => {
                  useAuthStore.getState().updateUser({
                    role: "clinician",
                    email: "clinician@example.test",
                    firstName: "Demo",
                    lastName: "Clinician",
                  });
                  router.replace("/(clinician)/schedule" as never);
                }}
              />
            </View>
          </View>
        ) : null}
      </ScrollView>

      {/* Phase Progression Action (current stop only) */}
      {current ? (
        <View style={[styles.footer, { paddingBottom: Math.max(spacing.md, insets.bottom) }]}>
          {renderPhaseAction(current, nameOf(current))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  actionRow: {
    alignItems: "stretch",
    borderTopColor: colors.separator,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: spacing.xxs,
    paddingTop: spacing.xs,
  },
  splitRow: {
    flexDirection: "row",
  },
  splitCell: {
    alignItems: "center",
    flex: 1,
    justifyContent: "center",
  },
  splitCellDivider: {
    borderLeftColor: colors.separator,
    borderLeftWidth: StyleSheet.hairlineWidth,
  },
  stopDot: {
    backgroundColor: colors.success,
    borderRadius: radius.full,
    height: 10,
    width: 10,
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
  // The stop to drive to next: the one grey panel on the screen.
  currentPanel: {
    backgroundColor: colors.systemBackground,
    borderCurve: "continuous",
    borderRadius: radius.xl,
    gap: spacing.sm,
    padding: spacing.gutter,
  },
  currentName: {
    color: colors.label,
  },
  emptyBlock: {
    gap: spacing.xxs,
  },
  emptyButton: {
    marginTop: spacing.md,
  },
  emptyTitle: {
    color: colors.label,
  },
  footer: {
    backgroundColor: colors.background,
    paddingHorizontal: spacing.gutter,
    paddingTop: spacing.sm,
  },
  gpsWarningText: {
    color: colors.warning,
  },
  header: {
    gap: spacing.xs,
  },
  lede: {
    color: colors.secondaryLabel,
    fontSize: 16,
    lineHeight: 24,
  },
  name: {
    color: colors.label,
    fontSize: 16,
    lineHeight: 24,
  },
  numberCircle: {
    alignItems: "center",
    backgroundColor: colors.background,
    borderColor: colors.separator,
    borderRadius: radius.full,
    borderWidth: 1,
    height: sizes.iconTile,
    justifyContent: "center",
    width: sizes.iconTile,
  },
  numberText: {
    color: colors.label,
  },
  patientInfo: {
    gap: 2,
  },
  pinnedLabel: {
    color: colors.secondaryLabel,
  },
  procedure: {
    color: colors.label,
    fontWeight: "600",
  },
  reorderColumn: {
    gap: spacing.xs,
  },
  reorderRow: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  roleBtnRow: {
    flexDirection: "row",
    gap: spacing.sm,
    justifyContent: "space-between",
  },
  roleHint: {
    color: colors.secondaryLabel,
    fontWeight: "600",
  },
  roleSection: {
    gap: spacing.xs,
  },
  rowMeta: {
    alignItems: "center",
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  secondary: {
    color: colors.secondaryLabel,
  },
  section: {
    gap: spacing.xxs,
  },
  sectionTitle: {
    fontSize: 22,
    fontWeight: "600",
    lineHeight: 28,
  },
  stopBadgeRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: spacing.xs,
  },
  stopNum: {
    color: colors.label,
  },
  stopRow: {
    alignItems: "flex-start",
    flexDirection: "row",
    gap: spacing.md,
    minHeight: sizes.row,
    paddingVertical: spacing.sm,
  },
  stopRowDivider: {
    borderTopColor: colors.separator,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  stopText: {
    flex: 1,
    gap: 2,
  },
  stopTop: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
  },
  title: {
    color: colors.label,
    flex: 1,
    fontSize: 32,
    lineHeight: 38,
  },
  titleRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: spacing.sm,
    justifyContent: "space-between",
  },
  vanBadgeRow: {
    alignItems: "center",
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
});
