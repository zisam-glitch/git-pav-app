import { formatGbp } from "@/lib/money";
import { useState } from "react";
import { View, StyleSheet, ScrollView, Alert } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useMutation } from "@tanstack/react-query";
import { useStripe } from "@stripe/stripe-react-native";
import Animated, { FadeInDown, ReduceMotion } from "react-native-reanimated";
import { ThemedText, Card, Button, DetailRow, AppIcon, bottomSpace } from "@/components";
import { colors, spacing, radius, motion } from "@/theme";
import {
  createVanRequest,
  cancelVanRequest,
  retryDepositAuthorization,
  presentVanDepositSheet,
  DepositCanceledError,
} from "@/features/van/van-api";
import { useShallow } from "zustand/react/shallow";
import { useVanStore } from "@/features/van/van-store";
import { VanTrackingMap } from "@/features/van/van-tracking-map";
import { VanMapFallback } from "@/features/van/van-map-fallback";

export default function VanConfirmScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const {
    availability,
    lat,
    lng,
    serviceId,
    serviceName,
    servicePricePence,
    serviceDurationMinutes,
    serviceDepositPence,
    getAccessDetailsPayload,
    setActiveRequestId,
    resetDraft,
  } = useVanStore(
    useShallow((s) => ({
      availability: s.availability,
      lat: s.lat,
      lng: s.lng,
      serviceId: s.serviceId,
      serviceName: s.serviceName,
      servicePricePence: s.servicePricePence,
      serviceDurationMinutes: s.serviceDurationMinutes,
      serviceDepositPence: s.serviceDepositPence,
      getAccessDetailsPayload: s.getAccessDetailsPayload,
      setActiveRequestId: s.setActiveRequestId,
      resetDraft: s.resetDraft,
    })),
  );
  const { initPaymentSheet, presentPaymentSheet } = useStripe();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const accessPayload = getAccessDetailsPayload();
  const etaLabel = availability?.etaLabel || null;

  /**
   * Create the request, then — when the backend is in real-Stripe mode —
   * present PaymentSheet so the patient authorizes the manual-capture
   * deposit hold. The deposit is captured server-side only if an operator
   * accepts; if the request is declined or times out the backend releases
   * the hold automatically.
   */
  const hasService = Boolean(serviceId);
  const depositPence = serviceDepositPence ?? 0;

  const submitRequest = async () => {
    if (!hasService) {
      Alert.alert("No Service Selected", "Please choose a service before requesting the van.");
      return;
    }
    setIsSubmitting(true);
    let requestId: string | null = null;
    try {
      const request = await createVanRequest({
        serviceId,
        accessDetails: accessPayload,
      });
      requestId = request.id;

      // A shipped app never carries on past a mock-payment server: no deposit would have been held (D6).
      if (request.isMockPayment && !__DEV__) {
        throw new Error("Payments aren't available right now. Please try again later.");
      }
      if (request.isMockPayment || !request.clientSecret) {
        // Mock-Stripe backend (or no deposit configured) — straight to tracking.
        setActiveRequestId(request.id);
        router.replace({
          pathname: "/(patient)/van/live-track",
          params: { requestId: request.id },
        } as never);
        return;
      }

      await presentVanDepositSheet(request.clientSecret, {
        initPaymentSheet,
        presentPaymentSheet,
      }, request);

      // Authorized. The webhook stamps the request server-side.
      setActiveRequestId(request.id);
      router.replace({
        pathname: "/(patient)/van/live-track",
        params: { requestId: request.id },
      } as never);
    } catch (err: unknown) {
      if (err instanceof DepositCanceledError) {
        // Patient dismissed the sheet — offer retry or release the hold.
        Alert.alert(
          "Deposit Not Authorized",
          "Your request is on hold, but the deposit hasn't been authorized yet. The van team can only dispatch once it is.",
          [
            {
              text: "Cancel Request",
              style: "destructive",
              onPress: () => {
                if (requestId) {
                  cancelVanRequest(requestId)
                    .then(() => resetDraft())
                    .catch(() => {});
                }
              },
            },
            { text: "Try Again", onPress: () => submitRequestRetry(requestId) },
          ]
        );
        return;
      }

      Alert.alert(
        "Request Failed",
        err instanceof Error ? err.message : "Could not dispatch van. Check that a van is online in your area."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  /** Retry just the PaymentSheet step after a dismissal (request already created). */
  const submitRequestRetry = async (requestId: string | null) => {
    if (!requestId) return;
    setIsSubmitting(true);
    try {
      // Re-fetch the intent secret server-side rather than reusing the stale one.
      const retry = await retryDepositAuthorization(requestId);
      if (retry.alreadyAuthorized || !retry.clientSecret) {
        setActiveRequestId(requestId);
        router.replace({
          pathname: "/(patient)/van/live-track",
          params: { requestId },
        } as never);
        return;
      }
      await presentVanDepositSheet(retry.clientSecret, {
        initPaymentSheet,
        presentPaymentSheet,
      }, retry);
      setActiveRequestId(requestId);
      router.replace({
        pathname: "/(patient)/van/live-track",
        params: { requestId },
      } as never);
    } catch {
      // Still not authorized — the live-track banner offers another retry.
      setActiveRequestId(requestId);
      router.replace({
        pathname: "/(patient)/van/live-track",
        params: { requestId },
      } as never);
    } finally {
      setIsSubmitting(false);
    }
  };

  const requestMutation = useMutation({
    mutationFn: () => submitRequest(),
  });
  const fullAddress = [
    accessPayload.addressLine1,
    accessPayload.addressLine2,
    accessPayload.city,
    accessPayload.postcode,
  ]
    .filter(Boolean)
    .join(", ");

  const parkingLabelMap: Record<string, string> = {
    private_driveway: "Private driveway",
    permit_bay: "Permit bay on the street",
    visitor: "Visitor bay at an office or site",
    other: "Another safe place to stop",
  };

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <ThemedText accessibilityRole="header" style={styles.pageTitle}>Review your van visit</ThemedText>

        {/* Where the van is going, as a still picture: the address is changed on the screen before. */}
        <Animated.View entering={FadeInDown.duration(motion.base).reduceMotion(ReduceMotion.System)} style={styles.mapCard}>
          <View style={styles.map} pointerEvents="none">
            <VanTrackingMap view={{ home: { latitude: lat, longitude: lng }, van: null, path: [], isRoadRoute: false }}
              interactive={false} fallback={<VanMapFallback />} />
          </View>
          <View style={styles.mapCaption}>
            <AppIcon name="mapPin" size={18} color={colors.label} />
            <ThemedText style={styles.mapAddress} numberOfLines={2}>{fullAddress || "Your address"}</ThemedText>
          </View>
        </Animated.View>

        {/* Visit Breakdown */}
        <Card style={styles.card}>
          {/* Wise "Confirm and send": small semibold group label over a hairline */}
          <ThemedText accessibilityRole="header" style={styles.title}>
            Your visit
          </ThemedText>

          <DetailRow label="Parking" value={parkingLabelMap[accessPayload.parkingType] || "Private driveway"} />
          {accessPayload.gateCode ? <DetailRow label="Gate or buzzer" value={accessPayload.gateCode} /> : null}
          <DetailRow label="Arrives" value={etaLabel ? `${etaLabel} from operator accept` : "Confirmed when the operator accepts"} />
          <DetailRow
            label="Treatment"
            value={
              hasService
                ? `${serviceName} (${serviceDurationMinutes} min)`
                : "No service selected"
            }
          />
        </Card>

        {/* Financials & Transparent Policy */}
        <Card style={styles.card}>
          <ThemedText accessibilityRole="header" style={styles.title}>
            Price and deposit
          </ThemedText>

          <DetailRow
            label="Treatment and call-out"
            value={hasService ? formatGbp(servicePricePence) : "–"}
          />

          <View style={styles.rowBetween}>
            <ThemedText variant="headline">Deposit due on accept</ThemedText>
            <ThemedText variant="headline" style={styles.depositPrice}>
              {depositPence > 0 ? formatGbp(depositPence) : "None"}
            </ThemedText>
          </View>

          <View style={styles.policyBox}>
            <ThemedText variant="caption" style={styles.policyNote}>
              {depositPence > 0
                ? "We place a hold for the deposit when you confirm. It's only taken if the van team accepts your request."
                : "No deposit is needed for this service."}
            </ThemedText>
            <ThemedText variant="caption" style={styles.policyNote}>
              If the request times out or is declined, any hold is released and you pay nothing.
            </ThemedText>
          </View>
        </Card>
      </ScrollView>

      {/* Action Footer */}
      <View style={[styles.footer, { paddingBottom: bottomSpace(insets.bottom, spacing.md) }]}>
        {/* Docked on the action, like Wise's "Max speed. Min fees" strip */}
        <View style={styles.holdBanner}>
          <ThemedText variant="caption" style={styles.holdText}>
            Live dispatch · an operator will confirm your visit
          </ThemedText>
        </View>
        <Button
          title={isSubmitting ? "Requesting your van…" : "Confirm and request the van"}
          arrow={!isSubmitting}
          size="lg"
          loading={isSubmitting}
          disabled={!hasService}
          onPress={() => requestMutation.mutate()}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  pageTitle: { color: colors.label, fontSize: 32, lineHeight: 38, letterSpacing: -0.8, fontWeight: "600" },
  card: {
    gap: 0,
    backgroundColor: "transparent",
    borderRadius: 0,
    padding: 0,
  },
  container: {
    backgroundColor: colors.background,
    flex: 1,
  },
  map: { backgroundColor: colors.inkSubtle, height: 148 },
  mapAddress: { color: colors.label, flex: 1, fontSize: 16, fontWeight: "600", lineHeight: 22 },
  mapCaption: { alignItems: "center", flexDirection: "row", gap: spacing.xs, padding: spacing.md },
  mapCard: {
    borderColor: colors.separator,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: "hidden",
  },
  content: {
    gap: spacing.lg,
    paddingHorizontal: spacing.gutter,
    paddingVertical: spacing.md,
    paddingBottom: spacing.xxl,
  },
  depositPrice: {
    color: colors.ink,
    fontWeight: "700",
  },
  footer: {
    backgroundColor: colors.background,
    borderTopColor: colors.separator,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: spacing.xs,
    paddingHorizontal: spacing.gutter,
    paddingVertical: spacing.sm,
  },
  holdBanner: {
    alignItems: "center",
    backgroundColor: colors.accentSubtle,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  holdText: {
    color: colors.ink,
    fontWeight: "600",
  },
  policyBox: {
    backgroundColor: colors.systemBackground,
    borderRadius: radius.lg,
    gap: 4,
    marginTop: spacing.sm,
    padding: spacing.md,
  },
  policyNote: {
    color: colors.secondaryLabel,
    lineHeight: 16,
  },
  rowBetween: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: spacing.xs,
  },
  title: {
    borderBottomColor: colors.separator,
    borderBottomWidth: StyleSheet.hairlineWidth,
    // Wise review captions ("Transfer details"): 14pt grey over a hairline.
    color: colors.secondaryLabel,
    fontSize: 14,
    fontWeight: "500",
    lineHeight: 20,
    marginBottom: spacing.xs,
    paddingBottom: spacing.xs,
  },
});
