import { formatGbp } from "@/lib/money";
import { useState, useEffect } from "react";
import { reportCaughtError } from "@/lib/caught-errors";
import { View, StyleSheet, ScrollView, Pressable, Switch, Alert, ActivityIndicator } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AppIcon, ThemedText, Input, Button } from "@/components";
import { colors, spacing, radius } from "@/theme";
import { useShallow } from "zustand/react/shallow";
import { useVanStore } from "@/features/van/van-store";
import { useBookingStore } from "@/features/booking/booking-store";
import { fetchServices } from "@/features/van/van-api";
import { Service } from "@/features/van/van-types";
import { PRACTICE_CONFIG } from "@/config/practice";

// Full UK postcode, with or without the space (the server checks it matches
// the patient's location).
const UK_POSTCODE = /^[A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2}$/i;

type ParkingType = "private_driveway" | "permit_bay" | "visitor" | "other";

const PARKING_OPTIONS: { key: ParkingType; a11y: string; title: string; subtitle: string }[] = [
  { key: "private_driveway", a11y: "Private driveway", title: "Private driveway (recommended)", subtitle: "Enough space for the van, off the main road." },
  { key: "permit_bay", a11y: "Permit bay", title: "On-street kerbside permit bay", subtitle: "If you have a permit or visitor voucher for the van, say so in the notes." },
  { key: "visitor", a11y: "Visitor parking bay", title: "Corporate / office visitor parking bay", subtitle: "Pre-authorized commercial or industrial parking area." },
  { key: "other", a11y: "Other safe kerb or loading bay", title: "Other safe kerb / loading bay", subtitle: "Legal stopping area with safe pedestrian and clinical access." },
];

// Wise flat radio row: 24pt circle on the left (ink fill and white check when
// selected), 16/24 semibold title, 14/20 grey subtitle, optional trailing value.
function RadioRow({ title, subtitle, trailing, selected, onPress, accessibilityLabel }: {
  title: string; subtitle?: string; trailing?: string; selected: boolean; onPress: () => void; accessibilityLabel: string;
}) {
  return (
    <Pressable accessibilityLabel={accessibilityLabel} accessibilityRole="radio" accessibilityState={{ selected }} onPress={onPress}
      style={({ pressed }) => [styles.radioRow, pressed && styles.pressed]}>
      <View style={[styles.radio, selected && styles.radioOn]}>
        {selected ? <AppIcon name="check" size={16} color={colors.onInk} /> : null}
      </View>
      <View style={styles.radioText}>
        <ThemedText variant="headline" style={styles.radioTitle}>{title}</ThemedText>
        {subtitle ? <ThemedText variant="footnote" style={styles.sub}>{subtitle}</ThemedText> : null}
      </View>
      {trailing ? <ThemedText variant="mono" style={styles.priceText}>{trailing}</ThemedText> : null}
    </Pressable>
  );
}

export default function VanAccessDetailsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const store = useVanStore(
    useShallow((s) => ({
      addressLine1: s.addressLine1,
      addressLine2: s.addressLine2,
      city: s.city,
      postcode: s.postcode,
      parkingType: s.parkingType,
      gateCode: s.gateCode,
      accessNotes: s.accessNotes,
      serviceId: s.serviceId,
      setService: s.setService,
      setAccessDetails: s.setAccessDetails,
    })),
  );
  // The treatment picked in the catalogue is saved to the booking draft.
  const pickedServiceId = useBookingStore((s) => s.service?.id);

  const [addressLine1, setAddressLine1] = useState(store.addressLine1 || "");
  const [addressLine2, setAddressLine2] = useState(store.addressLine2 || "");
  const [city, setCity] = useState(store.city || "");
  const [postcode, setPostcode] = useState(store.postcode || "");
  const [parkingType, setParkingType] = useState<ParkingType>(store.parkingType || "private_driveway");
  const [hasGatedAccess, setHasGatedAccess] = useState(!!store.gateCode);
  const [gateCode, setGateCode] = useState(store.gateCode || "");
  const [accessNotes, setAccessNotes] = useState(store.accessNotes || "");

  // Fetch services from API
  const [services, setServices] = useState<Service[]>([]);
  const [loadingServices, setLoadingServices] = useState(true);
  const [selectedServiceId, setSelectedServiceId] = useState<string>(store.serviceId || pickedServiceId || "");

  useEffect(() => {
    loadServices();
  }, []);

  const loadServices = async () => {
    try {
      setLoadingServices(true);
      const vanServices = await fetchServices("van");
      setServices(vanServices);
      
      // Set default service if none selected or if the stored service is not available
      if (!selectedServiceId || !vanServices.find(s => s.id === selectedServiceId)) {
        if (vanServices.length > 0) {
          setSelectedServiceId(vanServices[0].id);
        }
      }
    } catch (error) {
      Alert.alert("Error", "Failed to load available services. Please try again.");
      reportCaughtError(error, "failed to load services");
    } finally {
      setLoadingServices(false);
    }
  };

  const handleContinue = () => {
    if (!addressLine1.trim()) {
      Alert.alert("Missing Address", "Please enter your street address for the van arrival.");
      return;
    }

    if (!city.trim()) {
      Alert.alert("Missing City", "Please enter the town or city for the van arrival.");
      return;
    }
    if (!UK_POSTCODE.test(postcode.trim())) {
      Alert.alert("Check Your Postcode", `Please enter a full UK postcode, for example ${PRACTICE_CONFIG.examplePostcode}.`);
      return;
    }

    const chosenService = services.find((s) => s.id === selectedServiceId) || services[0];
    if (!chosenService) {
      Alert.alert("No Service Selected", "We couldn't load the van services. Please try again.");
      return;
    }

    store.setService({
      serviceId: chosenService.id,
      serviceName: chosenService.name,
      servicePricePence: chosenService.pricePence,
      serviceDurationMinutes: chosenService.durationMinutes,
      serviceDepositPence: chosenService.depositPence ?? null,
    });

    store.setAccessDetails({
      addressLine1: addressLine1.trim(),
      addressLine2: addressLine2.trim() || undefined,
      city: city.trim(),
      postcode: postcode.trim().toUpperCase(),
      parkingType,
      gateCode: hasGatedAccess ? gateCode.trim() : undefined,
      accessNotes: accessNotes.trim() || undefined,
    });

    // In live dispatch mode, bypass calendar slots and route directly to review & confirm!
    router.push("/(patient)/van/confirm" as any);
  };

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        {/* Header */}
        <View style={styles.header}>
          <ThemedText variant="largeTitle" style={styles.title}>
            Van parking & property access
          </ThemedText>
          <ThemedText style={styles.subtitle}>
            The dental van is a large van and needs space to park close to you. Tell us how to reach you and where it can park.
          </ThemedText>
        </View>

        {/* Destination Address */}
        <View style={styles.sectionCard}>
          <ThemedText accessibilityRole="header" style={styles.sectionTitle}>Destination address</ThemedText>
          <Input
            label="Street address"
            placeholder={`e.g. ${PRACTICE_CONFIG.exampleStreet}`}
            value={addressLine1}
            onChangeText={setAddressLine1}
          />
          <Input
            label="Apartment, suite, or flat (optional)"
            placeholder="e.g. Flat 3B"
            value={addressLine2}
            onChangeText={setAddressLine2}
          />
          <View style={styles.row}>
            <View style={styles.flex1}>
              <Input
                label="City"
                value={city}
                onChangeText={setCity}
              />
            </View>
            <View style={styles.flex1}>
              <Input
                label="Postcode"
                placeholder={`e.g. ${PRACTICE_CONFIG.examplePostcode}`}
                value={postcode}
                onChangeText={setPostcode}
                autoCapitalize="characters"
                autoCorrect={false}
              />
            </View>
          </View>
        </View>

        {/* Treatment Selection */}
        <View style={styles.section}>
          <ThemedText accessibilityRole="header" style={styles.sectionTitle}>Select clinical treatment</ThemedText>
          {loadingServices ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="small" color={colors.ink} />
              <ThemedText variant="caption" style={styles.loadingText}>
                Loading available services...
              </ThemedText>
            </View>
          ) : services.length === 0 ? (
            <ThemedText variant="footnote" style={styles.errorText}>
              No services available for van visits at this time.
            </ThemedText>
          ) : (
            <View style={styles.optionGroup}>
              {services.map((srv) => {
                const isSelected = selectedServiceId === srv.id;
                return (
                  <RadioRow
                    key={srv.id}
                    accessibilityLabel={srv.name}
                    selected={isSelected}
                    onPress={() => setSelectedServiceId(srv.id)}
                    title={srv.name}
                    subtitle={`${srv.description} · ${srv.durationMinutes} min visit`}
                    trailing={formatGbp(srv.pricePence)}
                  />
                );
              })}
            </View>
          )}
        </View>

        {/* Parking Type Selector */}
        <View style={styles.section}>
          <ThemedText accessibilityRole="header" style={styles.sectionTitle}>Where will the dental van park?</ThemedText>
          <View style={styles.optionGroup}>
            {PARKING_OPTIONS.map((opt) => (
              <RadioRow
                key={opt.key}
                accessibilityLabel={opt.a11y}
                selected={parkingType === opt.key}
                onPress={() => setParkingType(opt.key)}
                title={opt.title}
                subtitle={opt.subtitle}
              />
            ))}
          </View>
        </View>

        {/* Security / Gate Code */}
        <View style={styles.switchRow}>
          <View style={styles.switchInfo}>
            <ThemedText variant="headline">Gated entrance / intercom code</ThemedText>
            <ThemedText variant="caption" style={styles.sub}>
              Does our team require a buzzer, door code or security gate pass?
            </ThemedText>
          </View>
          <Switch
            value={hasGatedAccess}
            onValueChange={setHasGatedAccess}
            ios_backgroundColor={colors.switchOff}
              trackColor={{ true: colors.switchOn, false: colors.switchOff }}
            accessibilityRole="switch"
            accessibilityLabel="Gated Entrance or Intercom Code"
          />
        </View>

        {hasGatedAccess && (
          <Input
            label="Gate / buzzer instructions"
            placeholder="e.g. #1402 or 'Ring Flat 4 on arrival'"
            value={gateCode}
            onChangeText={setGateCode}
          />
        )}

        {/* Driver Instructions */}
        <Input
          label="Additional driver instructions"
          placeholder="e.g. One-way road, low hanging branches, narrow turning circle"
          multiline
          numberOfLines={2}
          value={accessNotes}
          onChangeText={setAccessNotes}
        />
      </ScrollView>

      {/* Footer */}
      <View style={[styles.footer, { paddingBottom: Math.max(spacing.md, insets.bottom) }]}>
        <Button
          title="Review & dispatch van"
              arrow
          size="lg"
          onPress={handleContinue}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // Wise "Enter their account details": grey group label over a hairline ("Recipient address")
  sectionTitle: {
    borderBottomColor: colors.separator,
    borderBottomWidth: StyleSheet.hairlineWidth,
    color: colors.secondaryLabel,
    fontSize: 15,
    lineHeight: 21,
    paddingBottom: spacing.xs,
    marginBottom: spacing.xxs,
  },
  container: {
    backgroundColor: colors.background,
    flex: 1,
  },
  content: {
    gap: spacing.lg,
    paddingHorizontal: spacing.gutter,
    paddingVertical: spacing.md,
    paddingBottom: spacing.xxl,
  },
  errorText: {
    color: colors.secondaryLabel,
  },
  flex1: {
    flex: 1,
  },
  footer: {
    backgroundColor: colors.background,
    paddingHorizontal: spacing.gutter,
    paddingVertical: spacing.sm,
  },
  header: {
    gap: spacing.xxs,
  },
  loadingContainer: {
    alignItems: "center",
    gap: spacing.sm,
    padding: spacing.lg,
  },
  loadingText: {
    color: colors.secondaryLabel,
  },
  optionGroup: {
    marginTop: spacing.xxs,
  },
  pressed: { opacity: 0.7 },
  radio: {
    alignItems: "center",
    borderColor: colors.inputUnderline,
    borderRadius: radius.full,
    borderWidth: 2,
    height: 24,
    justifyContent: "center",
    width: 24,
  },
  radioOn: {
    backgroundColor: colors.ink,
    borderColor: colors.ink,
  },
  radioRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: spacing.md,
    minHeight: 72,
    paddingVertical: spacing.sm,
  },
  radioText: {
    flex: 1,
    gap: 2,
  },
  radioTitle: {
    color: colors.label,
    lineHeight: 24,
  },
  priceText: {
    color: colors.label,
    fontWeight: "600",
  },
  row: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  section: {
    gap: spacing.xs,
  },
  sectionCard: {
    gap: spacing.sm,
  },
  sub: {
    color: colors.secondaryLabel,
  },
  subtitle: {
    color: colors.secondaryLabel,
    fontSize: 16,
    lineHeight: 24,
  },
  switchInfo: {
    flex: 1,
    gap: 2,
    paddingRight: spacing.sm,
  },
  switchRow: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    backgroundColor: "transparent",
    borderRadius: 0,
    borderTopColor: colors.separator,
    borderTopWidth: StyleSheet.hairlineWidth,
    padding: 0,
    paddingTop: spacing.md,
  },
  // Wise large title 32/38.
  title: {
    color: colors.label,
    fontSize: 32,
    letterSpacing: -0.8,
    lineHeight: 38,
  },
});
