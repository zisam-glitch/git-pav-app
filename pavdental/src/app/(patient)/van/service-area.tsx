import { useState, useEffect } from "react";
import { View, StyleSheet, ScrollView, Alert, Platform } from "react-native";
import { useRouter } from "expo-router";
import * as Location from "expo-location";
import { ThemedText, Input, Button, Card, Badge, AppIcon } from "@/components";
import { colors, spacing, radius, controlMetrics } from "@/theme";
import { checkVanCoverage } from "@/features/booking/booking-api";
import { fetchVanAvailability } from "@/features/van/van-api";
import { VanAvailability } from "@/features/van/van-types";
import { useVanStore } from "@/features/van/van-store";
import { PRACTICE_CONFIG } from "@/config/practice";

export default function VanServiceAreaScreen() {
  const router = useRouter();
  const setLocationCoverage = useVanStore((s) => s.setLocationCoverage);

  const [postcode, setPostcode] = useState("");
  const [checked, setChecked] = useState(false);
  const [coverageResult, setCoverageResult] = useState<{ isCovered?: boolean; message?: string; assignedVan?: string | null } | null>(null);
  const [availability, setAvailability] = useState<VanAvailability | null>(null);
  const [loading, setLoading] = useState(false);
  const [locationPermission, setLocationPermission] = useState<string | null>(null);
  const [currentLocation, setCurrentLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [, setUsingGPS] = useState(false);

  // Ask for location only when the patient taps "Use my current location"
  // (App Store guideline 5.1.1). If they already allowed it, locate them now.
  useEffect(() => {
    if (Platform.OS === "web") return;
    Location.getForegroundPermissionsAsync()
      .then(({ status }) => {
        setLocationPermission(status);
        if (status === "granted") getCurrentLocation();
      })
      .catch(() => {});
  }, []);

  const requestLocationPermission = async () => {
    if (Platform.OS === "web") {
      setLocationPermission("granted");
      return;
    }

    const { status } = await Location.requestForegroundPermissionsAsync();
    setLocationPermission(status);

    if (status === "granted") {
      getCurrentLocation();
    }
  };

  const getCurrentLocation = async () => {
    try {
      const location = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });

      const coords = {
        lat: location.coords.latitude,
        lng: location.coords.longitude,
      };
      setCurrentLocation(coords);
      checkCoverageWithGPS(coords);
    } catch (error) {
      Alert.alert(
        "Location Error",
        "Unable to get your current location. Please enter your postcode manually."
      );
    }
  };

  const checkCoverageWithGPS = async (coords: { lat: number; lng: number }) => {
    setLoading(true);
    setUsingGPS(true);
    try {
      const result = await checkVanCoverage({
        lat: coords.lat,
        lng: coords.lng,
      });
      setCoverageResult(result);
      setChecked(true);

      let avail: VanAvailability | null = null;
      if (result.isCovered) {
        try {
          avail = await fetchVanAvailability(coords.lat, coords.lng);
          setAvailability(avail);
        } catch {
          // non-fatal
        }
      }

      setLocationCoverage({
        // The server's nearest postcode (null if it couldn't find one; the
        // patient types it on the next screen). Never the sector name.
        postcode: result.postcode ?? "",
        lat: coords.lat,
        lng: coords.lng,
        isCovered: result.isCovered,
        availability: avail,
      });
    } catch (error) {
      Alert.alert("Coverage Check Failed", "Unable to verify coverage. Please try again.");
      setChecked(false);
    } finally {
      setLoading(false);
    }
  };

  const handleCheckCoverage = async () => {
    if (!postcode.trim()) {
      Alert.alert("Missing Postcode", "Please enter a UK postcode to check coverage.");
      return;
    }

    setLoading(true);
    setUsingGPS(false);
    try {
      const result = await checkVanCoverage({ postcode });
      setCoverageResult(result);
      setChecked(true);

      // Use actual coordinates from server response
      if (!result.coordinates) {
        Alert.alert("Geocoding Error", "Unable to get coordinates for this postcode. Please try a different postcode or use GPS.");
        setChecked(false);
        setLoading(false);
        return;
      }

      const lat = result.coordinates.lat;
      const lng = result.coordinates.lng;
      let avail: VanAvailability | null = null;

      if (result.isCovered) {
        try {
          avail = await fetchVanAvailability(lat, lng);
          setAvailability(avail);
        } catch {
          // non-fatal
        }
      }

      setLocationCoverage({
        postcode: result.postcode ?? postcode.toUpperCase().trim(),
        lat,
        lng,
        isCovered: result.isCovered,
        availability: avail,
      });
    } catch (error) {
      Alert.alert("Coverage Check Failed", "Unable to verify coverage. Please try again.");
      setChecked(false);
    } finally {
      setLoading(false);
    }
  };

  const handleUseGPS = () => {
    if (locationPermission === "granted") {
      getCurrentLocation();
    } else {
      requestLocationPermission();
    }
  };

  const handleChangeLocation = () => {
    setCurrentLocation(null);
    setUsingGPS(false);
    setChecked(false);
    setCoverageResult(null);
    setAvailability(null);
    setPostcode("");
  };

  const handleProceed = () => {
    router.push("/(patient)/van/access-details" as never);
  };

  const isCovered = coverageResult?.isCovered ?? false;
  const isVanOnline = availability?.available ?? false;

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <ThemedText variant="largeTitle" accessibilityRole="header" style={styles.title}>
            Check if the van comes to you
          </ThemedText>
          <ThemedText style={styles.subtitle}>
            Enter your location to verify coverage and view live estimated arrival times from our dental van.
          </ThemedText>
        </View>

        {/* Wise "Enter your address": the labelled field first, its action under it,
            then the other way in as a quieter control */}
        <View style={styles.searchBox}>
          <Input
            label="Postcode"
            placeholder={`e.g. ${PRACTICE_CONFIG.examplePostcode}`}
            autoCapitalize="characters"
            fieldStyle={styles.searchField}
            leftSlot={<AppIcon name="mapPin" size={20} color={colors.label} />}
            value={postcode}
            onChangeText={(val) => {
              setPostcode(val);
              setChecked(false);
              setCoverageResult(null);
              setAvailability(null);
              setUsingGPS(false);
            }}
          />
          <Button
            title={loading ? "Checking dispatch status..." : "Check live van availability"}
            variant="secondary"
            loading={loading}
            onPress={handleCheckCoverage}
          />
        </View>

        {/* GPS: the alternative, like Wise's "Enter address manually" */}
        {Platform.OS !== "web" && (
          <View style={styles.gpsSection}>
            <Button
              title={currentLocation ? "Refresh GPS location" : "Use my current location"}
              variant="ghost"
              onPress={handleUseGPS}
              disabled={loading}
            />
            {currentLocation && (
              <ThemedText variant="caption" style={styles.locationText}>
                Location found
              </ThemedText>
            )}
          </View>
        )}

        {/* Results */}
        {checked && (
          isCovered ? (
            <Card style={styles.coveredCard}>
              <View style={styles.badgeRow}>
                <Badge
                  label={isVanOnline ? "Van on shift" : "Van off duty"}
                  variant={isVanOnline ? "success" : "default"}
                />
                {coverageResult?.assignedVan ? (
                  <ThemedText variant="caption" style={styles.vanUnit}>
                    {coverageResult.assignedVan}
                  </ThemedText>
                ) : null}
              </View>

              {/* Live Dispatch Status */}
              {isVanOnline ? (
                <View style={styles.dispatchOnlineBanner}>
                  <ThemedText variant="headline" style={styles.dispatchEtaTitle}>
                    {availability?.etaLabel ? `Estimated arrival: ${availability.etaLabel}` : "Arrival time confirmed when the operator accepts"}
                  </ThemedText>
                  <ThemedText variant="caption" style={styles.dispatchEtaSub}>
                    {availability?.queueLength === 0
                      ? "Van is ready to drive directly to your location."
                      : `${availability?.queueLength} stop(s) ahead in queue. Live tracking updates dynamically.`}
                  </ThemedText>
                </View>
              ) : (
                <View style={styles.dispatchOfflineBanner}>
                  <ThemedText variant="headline" style={styles.offlineTitle}>
                    No van currently on duty in your area
                  </ThemedText>
                  <ThemedText variant="caption" style={styles.offlineSub}>
                    Our dental van works set shifts. No van is on shift in your area right now.
                  </ThemedText>
                  <View style={styles.alternativeButtons}>
                    <Button
                      title="Book central practice clinic"
                      variant="primary"
                      size="sm"
                      onPress={() => router.push("/(patient)/booking/service-catalog" as never)}
                    />
                    <Button
                      title="Book a video consult"
                      variant="secondary"
                      size="sm"
                      onPress={() => router.push("/(patient)/booking/service-catalog?channel=video" as never)}
                    />
                  </View>
                </View>
              )}

              <ThemedText variant="caption" style={styles.coveredBody}>
                {coverageResult?.message || "Our dental van can visit your private driveway, curb parking, or designated visitor bay."}
              </ThemedText>

              <View style={styles.features}>
                <View style={styles.featRow}>
                  <AppIcon name="check" size={13} color={colors.ink} />
                  <ThemedText variant="caption" style={styles.featItem}>
                    Treatment by a GDC-registered dentist
                  </ThemedText>
                </View>
                <View style={styles.featRow}>
                  <AppIcon name="check" size={13} color={colors.ink} />
                  <ThemedText variant="caption" style={styles.featItem}>
                    Live GPS tracking & automatic phase updates
                  </ThemedText>
                </View>
              </View>
            </Card>
          ) : (
            <Card style={styles.outOfAreaCard}>
              <ThemedText variant="headline" style={styles.outTitle}>
                Outside van coverage sector
              </ThemedText>
              <ThemedText variant="caption" style={styles.outBody}>
                Our mobile dental van does not currently cover this postcode. You can book an appointment at our central clinic practice or schedule a video consult.
              </ThemedText>
            <View style={styles.alternativeButtons}>
                <Button
                  title="See why & alternatives"
                  variant="secondary"
                  size="sm"
                  onPress={() => router.push("/(patient)/van/not-covered" as never)}
                />
                <Button
                  title="Try different postcode"
                  variant="ghost"
                  size="sm"
                  onPress={handleChangeLocation}
                />
                <Button
                  title="View clinics instead"
                  variant="ghost"
                  size="sm"
                  onPress={() => router.push("/(patient)/booking/service-catalog" as never)}
                />
              </View>
            </Card>
          )
        )}
      </ScrollView>

      {/* Action Footer */}
      {checked && isCovered && isVanOnline && (
        <View style={styles.footer}>
          <Button
            title="Continue to access & parking details"
            size="lg"
            onPress={handleProceed}
          />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  alternativeButtons: {
    gap: spacing.xs,
    marginTop: spacing.xs,
  },
  badgeRow: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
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
  coveredBody: {
    color: colors.secondaryLabel,
    lineHeight: 18,
    marginTop: spacing.xs,
  },
  coveredCard: {
    backgroundColor: colors.inkSubtle,
    gap: spacing.xs,
    padding: spacing.md,
  },
  dispatchEtaSub: {
    color: colors.ink,
    marginTop: 2,
  },
  dispatchEtaTitle: {
    color: colors.ink,
    fontWeight: "700",
  },
  dispatchOfflineBanner: {
    backgroundColor: colors.systemBackground,
    borderRadius: radius.sm,
    gap: 4,
    marginVertical: spacing.xs,
    padding: spacing.sm,
  },
  dispatchOnlineBanner: {
    backgroundColor: colors.systemBackground,
    borderColor: colors.ink,
    borderRadius: radius.sm,
    borderWidth: 1.5,
    gap: 2,
    marginVertical: spacing.xs,
    padding: spacing.sm,
  },
  featItem: {
    color: colors.ink,
    flex: 1,
  },
  featRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: spacing.xxs,
  },
  features: {
    borderTopColor: colors.ink,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: 4,
    marginTop: spacing.xs,
    paddingTop: spacing.xs,
  },
  footer: {
    backgroundColor: colors.background,
    paddingHorizontal: spacing.gutter,
    paddingVertical: spacing.sm,
  },
  gpsSection: {
    gap: spacing.xs,
  },
  header: {
    gap: spacing.xxs,
  },
  locationText: {
    color: colors.secondaryLabel,
    textAlign: "center",
  },
  offlineSub: {
    color: colors.secondaryLabel,
    lineHeight: 16,
  },
  offlineTitle: {
    color: colors.label,
  },
  outBody: {
    color: colors.secondaryLabel,
    lineHeight: 18,
  },
  outOfAreaCard: {
    backgroundColor: colors.systemBackground,
    gap: spacing.sm,
    padding: spacing.md,
  },
  outTitle: {
    color: colors.label,
  },
  searchBox: {
    gap: spacing.sm,
  },
  searchField: {
    borderRadius: controlMetrics.field.searchRadius,
  },
  subtitle: {
    color: colors.secondaryLabel,
    fontSize: 16,
    lineHeight: 24,
  },
  title: {
    color: colors.label,
    fontSize: 32,
    letterSpacing: -0.8,
    lineHeight: 38,
  },
  vanUnit: {
    color: colors.ink,
    fontWeight: "600",
  },
});
