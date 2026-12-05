import { useState } from "react";
import { View, StyleSheet, ScrollView, ActivityIndicator, Alert } from "react-native";
import { useRouter, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery } from "@tanstack/react-query";
import { ThemedText, Button, ErrorState, AppIcon, type AppIconName, bottomSpace } from "@/components";
import { colors, spacing, radius, sizes } from "@/theme";
import { queryKeys } from "@/lib/query-keys";
import { fetchCurrentShift } from "@/features/van/van-api";
import { useCheckInVanStopMutation } from "@/features/van/van-hooks";
import { VanServiceRequest } from "@/features/van/van-types";

// The stop (patient, address, procedure) comes from the operator's live shift
// queue, never from defaults (MC-2). Operators have no clinical-record access,
// so this screen shows no clinical flags; the clinician sees those.
export default function OperatorCheckInScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { stopId } = useLocalSearchParams<{ stopId?: string }>();

  const shiftQuery = useQuery({
    queryKey: queryKeys.van.operatorShift(),
    queryFn: fetchCurrentShift,
    enabled: !!stopId,
  });

  const [vanParked, setVanParked] = useState(false);
  const [patientBoarded, setPatientBoarded] = useState(false);
  const checkInMutation = useCheckInVanStopMutation();
  const isCheckingIn = checkInMutation.isPending;

  if (!stopId) {
    return (
      <View style={styles.centered}>
        <ErrorState illustration="notFound" message="Open check-in from a stop on your route. No stop is selected." />
      </View>
    );
  }
  if (shiftQuery.isLoading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator accessibilityLabel="Loading stop" />
      </View>
    );
  }
  const stop = (shiftQuery.data?.queue as VanServiceRequest[] | undefined)?.find((s) => s.id === stopId);
  if (shiftQuery.isError || !stop) {
    return (
      <View style={styles.centered}>
        <ErrorState
          message="This stop isn't on your current shift, so it can't be checked in."
          onRetry={() => shiftQuery.refetch()}
        />
      </View>
    );
  }

  const patientName = [stop.patient?.firstName, stop.patient?.lastName].filter(Boolean).join(" ") || "Patient";
  const address =
    [stop.accessDetails?.addressLine1, stop.accessDetails?.postcode].filter(Boolean).join(", ") || "Address not recorded";
  const procedure = stop.service?.name ?? "Procedure not recorded";

  const handleStartTreatment = async () => {
    try {
      await checkInMutation.mutateAsync(stop.id);
      router.push({
        pathname: "/(operator)/offline-capture" as any,
        params: { stopId: stop.id, patientName, procedure },
      });
    } catch (err: any) {
      Alert.alert("Check-in failed", err?.message || "Check-in failed");
    }
  };

  // Wise "Steps to complete" row: a bare 24pt icon (a small green tick badge once
  // confirmed), bold title, grey body, small pill on the right.
  const renderCheck = (
    icon: AppIconName,
    title: string,
    subtitle: string,
    done: boolean,
    doneLabel: string,
    onConfirm: () => void,
  ) => (
    <View style={styles.checkItem}>
      <View style={styles.stepIcon} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <AppIcon name={icon} size={24} color={colors.label} />
        {done ? (
          <View style={styles.stepTick}>
            <AppIcon name="check" size={10} color={colors.onInk} />
          </View>
        ) : null}
      </View>
      <View style={styles.checkInfo}>
        <ThemedText variant="headline" style={styles.checkTitle}>
          {title}
        </ThemedText>
        <ThemedText variant="footnote" style={styles.sub}>
          {subtitle}
        </ThemedText>
      </View>
      <Button
        title={done ? doneLabel : "Confirm"}
        size="sm"
        variant={done ? "ghost" : "secondary"}
        onPress={onConfirm}
      />
    </View>
  );

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <ThemedText variant="largeTitle" accessibilityRole="header" style={styles.title}>
            Arrival & patient boarding
          </ThemedText>
          <ThemedText variant="body" style={styles.subtitle}>
            {address} · {patientName} · {procedure}
          </ThemedText>
        </View>

        {/* Access Checklist */}
        <View style={styles.section}>
          <ThemedText variant="overline" accessibilityRole="header" style={styles.sectionTitle}>
            On-site operational checklist
          </ThemedText>
          <View>
            {renderCheck(
              "truck",
              "1. Vehicle safely positioned",
              "Handbrake engaged, levelling stabilisers deployed.",
              vanParked,
              "Secured",
              () => setVanParked(true),
            )}
            {renderCheck(
              "profile",
              "2. Patient boarded in surgery",
              "Patient welcomed inside surgery bay, seated in dental chair.",
              patientBoarded,
              "Seated",
              () => setPatientBoarded(true),
            )}
          </View>
        </View>
      </ScrollView>

      {/* Footer */}
      <View style={[styles.footer, { paddingBottom: bottomSpace(insets.bottom, spacing.md) }]}>
        <Button
          title="Check in and start treatment"
          size="lg"
          loading={isCheckingIn}
          disabled={!vanParked || !patientBoarded || isCheckingIn}
          onPress={handleStartTreatment}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  centered: {
    alignItems: "center",
    backgroundColor: colors.background,
    flex: 1,
    justifyContent: "center",
    padding: spacing.md,
  },
  checkInfo: {
    flex: 1,
    gap: 2,
  },
  checkItem: {
    alignItems: "flex-start",
    flexDirection: "row",
    gap: spacing.md,
    minHeight: sizes.row,
    paddingVertical: spacing.sm,
  },
  checkTitle: {
    color: colors.label,
    fontSize: 16,
    lineHeight: 24,
  },
  container: {
    backgroundColor: colors.background,
    flex: 1,
  },
  content: {
    gap: spacing.xl,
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
  section: {
    gap: spacing.xxs,
  },
  // Wise caption: grey 14pt over a hairline.
  sectionTitle: {
    borderBottomColor: colors.separator,
    borderBottomWidth: StyleSheet.hairlineWidth,
    color: colors.secondaryLabel,
    paddingBottom: spacing.sm,
  },
  stepIcon: {
    paddingTop: 2,
    width: 28,
  },
  stepTick: {
    alignItems: "center",
    backgroundColor: colors.successFill,
    borderColor: colors.background,
    borderRadius: radius.full,
    borderWidth: 1.5,
    bottom: -4,
    height: 16,
    justifyContent: "center",
    position: "absolute",
    right: -2,
    width: 16,
  },
  sub: {
    color: colors.secondaryLabel,
  },
  subtitle: {
    color: colors.secondaryLabel,
    fontSize: 16,
    lineHeight: 24,
  },
  title: {
    color: colors.label,
    fontSize: 32,
    lineHeight: 38,
  },
});
