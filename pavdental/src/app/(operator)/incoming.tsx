import { View, StyleSheet, ScrollView, Alert } from "react-native";
import { useRouter } from "expo-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { ThemedText, AppIcon, Badge, Button, ErrorState, Skeleton, type AppIconName } from "@/components";
import { requestAreaLabel } from "@/features/van/request-area";
import { colors, spacing, radius, sizes } from "@/theme";
import { fetchCurrentShift, acceptRequest, declineRequest } from "@/features/van/van-api";
import { useScreenPollInterval } from "@/lib/app-focus";

export default function OperatorIncomingScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const pollInterval = useScreenPollInterval(5000);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["operator-shift"],
    queryFn: fetchCurrentShift,
    refetchInterval: pollInterval, // Poll every 5s for new requests while active
  });

  const incoming = data?.incoming ?? [];

  const acceptMutation = useMutation({
    mutationFn: (id: string) => acceptRequest(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["operator-shift"] });
      Alert.alert("Request Accepted", "Added to your live dispatch queue.");
    },
    onError: (err: any) => {
      Alert.alert("Could Not Accept", err.message || "Failed to accept request");
    },
  });

  const declineMutation = useMutation({
    mutationFn: (id: string) => declineRequest(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["operator-shift"] });
    },
    onError: (err: any) => {
      Alert.alert("Could Not Decline", err.message || "Failed to decline request");
    },
  });

  const handleDecline = (id: string, name: string) => {
    Alert.alert(
      "Decline Request",
      `Are you sure you want to decline the request from ${name}?`,
      [
        { text: "Cancel", style: "cancel" },
        { text: "Decline", style: "destructive", onPress: () => declineMutation.mutate(id) },
      ]
    );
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
          message="We couldn't load incoming requests. Check your connection and try again."
          onRetry={() => refetch()}
        />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <ThemedText variant="largeTitle" accessibilityRole="header" style={styles.pageTitle}>
            Incoming requests
          </ThemedText>
          <ThemedText variant="body" style={styles.lede}>
            Requests expire in 4 minutes if not accepted.
          </ThemedText>
        </View>

        {incoming.length === 0 ? (
          <View style={styles.emptyBlock}>
            <ThemedText variant="headline" style={styles.emptyTitle}>
              No incoming requests
            </ThemedText>
            <ThemedText variant="body" style={styles.lede}>
              New patient requests in your coverage area will appear here automatically.
            </ThemedText>
            <Button
              title="Return to shift console"
              variant="secondary"
              size="lg"
              style={styles.emptyButton}
              onPress={() => router.back()}
            />
          </View>
        ) : (
          incoming.map((req, index) => {
            const patientName = `${req.patient?.firstName ?? "Patient"} ${req.patient?.lastName ?? ""}`.trim();
            const initials =
              [req.patient?.firstName, req.patient?.lastName]
                .filter(Boolean)
                .map((part) => (part as string)[0]?.toUpperCase())
                .join("") || "P";
            const timeRemaining = Math.max(
              0,
              Math.round((new Date(req.expiresAt).getTime() - Date.now()) / 1000 / 60)
            );

            return (
              <View key={req.id} style={[styles.request, index > 0 && styles.requestDivider]}>
                {/* Flat Wise row: initials circle, name, service, expiry pill */}
                <View style={styles.row}>
                  <View
                    style={styles.initialCircle}
                    accessibilityElementsHidden
                    importantForAccessibility="no-hide-descendants"
                  >
                    <ThemedText variant="headline" style={styles.initialText}>
                      {initials}
                    </ThemedText>
                  </View>
                  <View style={styles.rowText}>
                    <ThemedText variant="headline" style={styles.name}>
                      {patientName}
                    </ThemedText>
                    {req.service?.name ? (
                      <ThemedText variant="footnote" style={styles.detail}>
                        {req.service.name}
                      </ThemedText>
                    ) : null}
                  </View>
                  <Badge label={`Expires in ~${timeRemaining}m`} variant="warning" />
                </View>

                {/* Courier offer: each fact on its own line with a small leading icon, under a hairline. */}
                <View style={styles.details}>
                  <DetailLine icon="mapPin">{requestAreaLabel(req.accessDetails)}</DetailLine>
                  <DetailLine icon="truck">Parking: {req.accessDetails?.parkingType?.replace("_", " ")}</DetailLine>
                  {req.accessDetails?.gateCode && <DetailLine icon="key">Gate: {req.accessDetails.gateCode}</DetailLine>}
                  {req.accessDetails?.accessNotes && (
                    <DetailLine icon="notes">Note: {req.accessDetails.accessNotes}</DetailLine>
                  )}
                  {req.etaSecondsSnapshot && (
                    <DetailLine icon="clock" strong>
                      Initial ETA: ~{Math.round(req.etaSecondsSnapshot / 60)} min
                    </DetailLine>
                  )}
                </View>

                {/* Accept is the primary pill; Decline the secondary pill below it */}
                <View style={styles.actions}>
                  <Button
                    title="Accept stop"
                    arrow
                    variant="primary"
                    size="lg"
                    loading={acceptMutation.isPending}
                    onPress={() => acceptMutation.mutate(req.id)}
                  />
                  <Button
                    title="Decline"
                    variant="ghost"
                    size="lg"
                    style={styles.outlineButton}
                    loading={declineMutation.isPending}
                    onPress={() => handleDecline(req.id, patientName)}
                  />
                </View>
              </View>
            );
          })
        )}
      </ScrollView>
    </View>
  );
}

/** One offer fact: 18pt ink icon, then the text. */
function DetailLine({ icon, strong = false, children }: { icon: AppIconName; strong?: boolean; children: React.ReactNode }) {
  return (
    <View style={styles.detailLine}>
      <AppIcon name={icon} size={18} color={colors.ink} />
      <ThemedText variant="footnote" style={[styles.detailText, strong && styles.eta]}>
        {children}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  detailLine: {
    alignItems: "center",
    flexDirection: "row",
    gap: spacing.sm,
    minHeight: 28,
  },
  detailText: {
    color: colors.label,
    flex: 1,
  },
  // Wise secondary: white pill with a 1pt ink outline.
  outlineButton: {
    borderColor: colors.ink,
    borderWidth: 1,
  },
  actions: {
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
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
  detail: {
    color: colors.secondaryLabel,
  },
  details: {
    borderTopColor: colors.separator,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: spacing.xxs,
    paddingTop: spacing.sm,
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
  eta: {
    color: colors.label,
    fontWeight: "600",
  },
  header: {
    gap: spacing.xs,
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
  name: {
    color: colors.label,
    fontSize: 16,
    lineHeight: 24,
  },
  pageTitle: { fontSize: 32, lineHeight: 38 },
  request: {
    gap: spacing.xs,
  },
  requestDivider: {
    borderTopColor: colors.separator,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: spacing.lg,
  },
  row: {
    alignItems: "center",
    flexDirection: "row",
    gap: spacing.md,
    minHeight: sizes.row,
  },
  rowText: {
    flex: 1,
    gap: 2,
  },
});
