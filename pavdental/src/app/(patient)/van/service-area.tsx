import { useState, useEffect, useRef } from "react";
import { View, StyleSheet, ScrollView, Platform, Keyboard, useWindowDimensions, type LayoutChangeEvent } from "react-native";
import { useRouter } from "expo-router";
import * as Location from "expo-location";
import { LinearGradient } from "expo-linear-gradient";
import Animated, { FadeInDown, ReduceMotion, useAnimatedStyle, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ThemedText, Input, Button, AppIcon, IconButton, ListRow, IconTile, bottomSpace } from "@/components";
import { colors, spacing, radius, motion, controlMetrics } from "@/theme";
import { checkVanCoverage } from "@/features/booking/booking-api";
import { fetchVanAvailability } from "@/features/van/van-api";
import { VanAvailability } from "@/features/van/van-types";
import { useVanStore } from "@/features/van/van-store";
import { VanTrackingMap } from "@/features/van/van-tracking-map";
import { VanMapFallback } from "@/features/van/van-map-fallback";
import { PRACTICE_CONFIG } from "@/config/practice";

// First step of a van visit: where should the van come? A map takes the top of
// the screen and moves to the postcode or location once it is checked, with a
// pin on it; the answer (van on shift and how soon, no van on shift, or not in
// the area) rises in under the field. The map gives way to the field while
// the keyboard is up. Nothing here is an alert box: problems show under the
// field they belong to.

type Coverage = { isCovered?: boolean; message?: string; assignedVan?: string | null };
type Busy = "postcode" | "location" | null;

const CLEAR = "rgba(255,255,255,0)";
const enter = (delay = 0) => FadeInDown.duration(motion.base).delay(delay).reduceMotion(ReduceMotion.System);

export default function VanServiceAreaScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const setLocationCoverage = useVanStore((s) => s.setLocationCoverage);

  const [postcode, setPostcode] = useState("");
  const [checked, setChecked] = useState(false);
  const [coverageResult, setCoverageResult] = useState<Coverage | null>(null);
  const [availability, setAvailability] = useState<VanAvailability | null>(null);
  const [busy, setBusy] = useState<Busy>(null);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [locationPermission, setLocationPermission] = useState<string | null>(null);
  const [place, setPlace] = useState<{ lat: number; lng: number } | null>(null);
  const [typing, setTyping] = useState(false);

  // Ask for location only when the patient taps "Use my current location"
  // (App Store guideline 5.1.1). If they already allowed it, locate them now.
  useEffect(() => {
    if (Platform.OS === "web") return;
    Location.getForegroundPermissionsAsync()
      .then(({ status }) => {
        setLocationPermission(status);
        if (status === "granted") getCurrentLocation(true);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const show = Keyboard.addListener(Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow", () => setTyping(true));
    const hide = Keyboard.addListener(Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide", () => setTyping(false));
    return () => { show.remove(); hide.remove(); };
  }, []);

  const clearAnswer = () => {
    setChecked(false);
    setCoverageResult(null);
    setAvailability(null);
  };

  const requestLocationPermission = async () => {
    if (Platform.OS === "web") {
      setLocationPermission("granted");
      return;
    }
    const { status } = await Location.requestForegroundPermissionsAsync();
    setLocationPermission(status);
    if (status === "granted") getCurrentLocation();
    else setLocationError("Location is off for Pav Dental. Enter your postcode instead, or allow location in Settings.");
  };

  /** `unasked` is the look on opening the screen: if it finds nothing, the patient is not told off for it. */
  const getCurrentLocation = async (unasked = false) => {
    setBusy("location");
    setLocationError(null);
    try {
      const location = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      await checkCoverageAt({ lat: location.coords.latitude, lng: location.coords.longitude }, unasked);
    } catch {
      if (!unasked) setLocationError("We couldn't find your location. Enter your postcode instead.");
    } finally {
      setBusy(null);
    }
  };

  /** Van availability is a nice-to-have on top of coverage: without it the patient is told no van is on shift. */
  const availabilityAt = async (lat: number, lng: number): Promise<VanAvailability | null> => {
    try {
      return await fetchVanAvailability(lat, lng);
    } catch {
      return null;
    }
  };

  const checkCoverageAt = async (coords: { lat: number; lng: number }, unasked = false) => {
    try {
      const result = await checkVanCoverage({ lat: coords.lat, lng: coords.lng });
      const avail = result.isCovered ? await availabilityAt(coords.lat, coords.lng) : null;
      setFieldError(null);
      setPlace(coords);
      setCoverageResult(result);
      setAvailability(avail);
      setChecked(true);
      setLocationCoverage({
        // The server's nearest postcode (null if it couldn't find one; the
        // patient types it on the next screen). Never the sector name.
        postcode: result.postcode ?? "",
        lat: coords.lat,
        lng: coords.lng,
        isCovered: result.isCovered,
        availability: avail,
      });
    } catch {
      clearAnswer();
      if (!unasked) setLocationError("We couldn't check that location. Check your connection and try again.");
    }
  };

  /** `typed` is the field's own text when Return sent it: the state can be a keystroke behind. */
  const handleCheckCoverage = async (typed?: string) => {
    const entered = (typed ?? postcode).trim();
    if (typed !== undefined && typed !== postcode) setPostcode(typed);
    if (!entered) {
      setFieldError("Enter a UK postcode to check.");
      return;
    }
    Keyboard.dismiss();
    setBusy("postcode");
    setFieldError(null);
    setLocationError(null);
    try {
      const result = await checkVanCoverage({ postcode: entered });
      // The map and the next screen both need to know where the postcode is.
      if (!result.coordinates) {
        clearAnswer();
        setFieldError("We couldn't find that postcode. Check it, or use your current location.");
        return;
      }
      const { lat, lng } = result.coordinates;
      const avail = result.isCovered ? await availabilityAt(lat, lng) : null;
      setPlace({ lat, lng });
      setCoverageResult(result);
      setAvailability(avail);
      setChecked(true);
      setLocationCoverage({
        postcode: result.postcode ?? entered.toUpperCase(),
        lat,
        lng,
        isCovered: result.isCovered,
        availability: avail,
      });
    } catch {
      clearAnswer();
      setFieldError("We couldn't check that postcode. Check your connection and try again.");
    } finally {
      setBusy(null);
    }
  };

  const handleUseGPS = () => {
    if (locationPermission === "granted") getCurrentLocation();
    else requestLocationPermission();
  };

  const handleChangeLocation = () => {
    setPlace(null);
    clearAnswer();
    setPostcode("");
    setFieldError(null);
  };

  // The answer arrives under the fold on most phones, so the page moves up to show it.
  const scroll = useRef<ScrollView>(null);
  const showAnswer = (e: LayoutChangeEvent) => scroll.current?.scrollTo({ y: Math.max(0, e.nativeEvent.layout.y - spacing.md), animated: true });

  const isCovered = coverageResult?.isCovered ?? false;
  const isVanOnline = availability?.available ?? false;
  const canContinue = checked && isCovered && isVanOnline;

  // The map has a little over a third of the screen, and steps back to a strip while the patient types.
  const mapHeight = Math.max(220, Math.round(windowHeight * 0.36));
  const stripHeight = insets.top + 64;
  const stageStyle = useAnimatedStyle(() => ({ height: withTiming(typing ? stripHeight : mapHeight, { duration: motion.base }) }), [typing, mapHeight, stripHeight]);
  const home = place ? { latitude: place.lat, longitude: place.lng } : { latitude: PRACTICE_CONFIG.location.lat, longitude: PRACTICE_CONFIG.location.lng };

  return (
    <View style={styles.container}>
      <Animated.View style={[styles.stage, stageStyle]}>
        <VanTrackingMap view={{ home, van: null, path: [], isRoadRoute: false }} pin={Boolean(place)} fallback={<VanMapFallback pin={Boolean(place)} />} />
        {/* The map melts into the page instead of ending on a line. */}
        <LinearGradient pointerEvents="none" colors={[CLEAR, colors.background]} style={styles.fade} />
        <IconButton icon="arrowLeft" label="Go back" variant="soft" onPress={() => router.back()}
          style={[styles.back, { top: insets.top + spacing.xs }]} />
        {checked && !typing ? <Animated.View entering={enter()} style={styles.mapChip} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <View style={[styles.dot, { backgroundColor: canContinue ? colors.successFill : isCovered ? colors.warningFill : colors.tertiaryLabel }]} />
          <ThemedText style={styles.mapChipText}>{canContinue ? "Van on shift" : isCovered ? "No van on shift" : "Outside the van's area"}</ThemedText>
        </Animated.View> : null}
      </Animated.View>

      <ScrollView ref={scroll} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
        <View style={styles.header}>
          <ThemedText variant="largeTitle" accessibilityRole="header" style={styles.title}>
            Where should the van come?
          </ThemedText>
          <ThemedText style={styles.subtitle}>
            Enter your postcode or use your location. We'll check the van covers it and how soon it could reach you.
          </ThemedText>
        </View>

        <View style={styles.searchBox}>
          <Input
            label="Postcode"
            placeholder={`e.g. ${PRACTICE_CONFIG.examplePostcode}`}
            autoCapitalize="characters"
            autoCorrect={false}
            returnKeyType="search"
            onSubmitEditing={(e) => handleCheckCoverage(e.nativeEvent.text)}
            fieldStyle={styles.searchField}
            leftSlot={<AppIcon name="mapPin" size={20} color={colors.label} />}
            error={fieldError ?? undefined}
            value={postcode}
            onChangeText={(val) => {
              setPostcode(val);
              setFieldError(null);
              clearAnswer();
            }}
          />
          <Button
            title={busy === "postcode" ? "Checking…" : "Check this postcode"}
            variant={checked ? "secondary" : "primary"}
            loading={busy === "postcode"}
            disabled={busy === "location"}
            onPress={() => handleCheckCoverage()}
          />
          {Platform.OS !== "web" && (
            <Button
              title={busy === "location" ? "Finding you…" : "Use my current location"}
              variant="ghost"
              loading={busy === "location"}
              disabled={busy === "postcode"}
              onPress={handleUseGPS}
            />
          )}
          {locationError ? <ThemedText variant="footnote" style={styles.problem} accessibilityLiveRegion="polite">{locationError}</ThemedText> : null}
        </View>

        {checked && isCovered && isVanOnline ? (
          <Animated.View entering={enter()} onLayout={showAnswer} style={styles.answer} accessibilityLiveRegion="polite">
            <View style={styles.answerHead}>
              <ThemedText accessibilityRole="header" style={styles.answerTitle}>
                {availability?.etaLabel ? `Estimated arrival: ${availability.etaLabel}` : "The van can come to you"}
              </ThemedText>
              {coverageResult?.assignedVan ? <ThemedText variant="footnote" style={styles.vanUnit}>{coverageResult.assignedVan}</ThemedText> : null}
            </View>
            <ThemedText style={styles.answerBody}>
              {!availability?.etaLabel ? "Your arrival time is confirmed when the operator accepts. " : ""}
              {availability?.queueLength === 0
                ? "The van is ready to drive straight to you."
                : `${availability?.queueLength} stop(s) ahead of you. Live tracking updates as it goes.`}
            </ThemedText>
            {coverageResult?.message ? <ThemedText variant="footnote" style={styles.quiet}>{coverageResult.message}</ThemedText> : null}
            <View style={styles.features}>
              {["Treatment by a GDC-registered dentist", "Live tracking from the moment it sets off"].map((line) => (
                <View key={line} style={styles.featRow}>
                  <AppIcon name="check" size={16} color={colors.success} />
                  <ThemedText variant="footnote" style={styles.featItem}>{line}</ThemedText>
                </View>
              ))}
            </View>
          </Animated.View>
        ) : null}

        {checked && isCovered && !isVanOnline ? (
          <Animated.View entering={enter()} onLayout={showAnswer} style={styles.answer} accessibilityLiveRegion="polite">
            <ThemedText accessibilityRole="header" style={styles.answerTitle}>No van is on shift near you right now</ThemedText>
            <ThemedText style={styles.answerBody}>
              You're in the van's area, but it works set shifts and none is on at the moment. Try again later, or book another way.
            </ThemedText>
            <View>
              <ListRow inset="flush" title="Visit a practice" subtitle="Book a visit at one of our clinics." left={<IconTile icon="plus" />} chevron
                onPress={() => router.push("/(patient)/booking/service-catalog" as never)} />
              <ListRow inset="flush" title="Book a video consult" subtitle="A dentist can assess, prescribe and refer." left={<IconTile icon="video" />} chevron separator={false}
                onPress={() => router.push("/(patient)/booking/service-catalog?channel=video" as never)} />
            </View>
          </Animated.View>
        ) : null}

        {checked && !isCovered ? (
          <Animated.View entering={enter()} onLayout={showAnswer} style={styles.answer} accessibilityLiveRegion="polite">
            <ThemedText accessibilityRole="header" style={styles.answerTitle}>The van doesn't reach this postcode yet</ThemedText>
            <ThemedText style={styles.answerBody}>
              You can still see a dentist at one of our clinics or on a video consult.
            </ThemedText>
            <View>
              <ListRow inset="flush" title="See why and other options" left={<IconTile icon="truck" />} chevron
                onPress={() => router.push("/(patient)/van/not-covered" as never)} />
              <ListRow inset="flush" title="Visit a practice instead" left={<IconTile icon="plus" />} chevron
                onPress={() => router.push("/(patient)/booking/service-catalog" as never)} />
              <ListRow inset="flush" title="Try a different postcode" left={<IconTile icon="mapPin" />} chevron separator={false}
                onPress={handleChangeLocation} />
            </View>
          </Animated.View>
        ) : null}
      </ScrollView>

      {canContinue && !typing ? (
        <Animated.View entering={enter(80)} style={[styles.footer, { paddingBottom: bottomSpace(insets.bottom, spacing.md) }]}>
          <Button title="Continue" arrow size="lg" onPress={() => router.push("/(patient)/van/access-details" as never)} />
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  answer: {
    borderTopColor: colors.separator,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: spacing.xs,
    paddingTop: spacing.lg,
  },
  answerBody: { color: colors.secondaryLabel, fontSize: 16, lineHeight: 24 },
  answerHead: { alignItems: "baseline", flexDirection: "row", gap: spacing.sm, justifyContent: "space-between" },
  answerTitle: { color: colors.label, flex: 1, fontSize: 22, fontWeight: "600", lineHeight: 28 },
  back: { left: spacing.gutter, position: "absolute" },
  container: { backgroundColor: colors.background, flex: 1 },
  content: {
    gap: spacing.lg,
    paddingBottom: spacing.xxl,
    paddingHorizontal: spacing.gutter,
    paddingTop: spacing.xs,
  },
  dot: { borderRadius: radius.full, height: 8, width: 8 },
  fade: { bottom: 0, height: 56, left: 0, position: "absolute", right: 0 },
  featItem: { color: colors.label, flex: 1 },
  featRow: { alignItems: "center", flexDirection: "row", gap: spacing.xs },
  features: { gap: spacing.xs, marginTop: spacing.xs },
  footer: {
    backgroundColor: colors.background,
    borderTopColor: colors.separator,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: spacing.gutter,
    paddingTop: spacing.sm,
  },
  header: { gap: spacing.xxs },
  mapChip: {
    alignItems: "center",
    backgroundColor: colors.background,
    borderColor: colors.separator,
    borderRadius: radius.full,
    borderWidth: StyleSheet.hairlineWidth,
    bottom: 44,
    flexDirection: "row",
    gap: spacing.xs,
    left: spacing.gutter,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xxs,
    position: "absolute",
  },
  mapChipText: { color: colors.label, fontSize: 14, fontWeight: "600", lineHeight: 20 },
  problem: { color: colors.danger, textAlign: "center" },
  quiet: { color: colors.secondaryLabel },
  searchBox: { gap: spacing.sm },
  searchField: { borderRadius: controlMetrics.field.searchRadius },
  stage: { backgroundColor: colors.inkSubtle, overflow: "hidden" },
  subtitle: { color: colors.secondaryLabel, fontSize: 16, lineHeight: 24 },
  title: { color: colors.label, fontSize: 32, letterSpacing: -0.8, lineHeight: 38 },
  vanUnit: { color: colors.secondaryLabel, fontWeight: "600" },
});
