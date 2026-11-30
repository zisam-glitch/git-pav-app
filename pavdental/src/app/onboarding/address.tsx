import { authVisuals } from '@/features/auth/auth-visuals';
import { AuthInput as Input, authFormStyles, useAuthKeyboard } from '@/features/auth/auth-form';
import { normalisePostcode } from '@/features/onboarding/validation';
import { useState, useRef, useEffect } from 'react';
import {
  View,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Keyboard,
  Pressable,
  ActivityIndicator,
} from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  LinearTransition,
  ReduceMotion,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { ThemedText, Button, FlowHeader, AppIcon } from '@/components';
import { colors, spacing, controlMetrics } from '@/theme';
import { useOnboardingStore } from '@/features/onboarding/onboarding-store';
import { searchUkAddresses, type AddressSuggestion } from '@/features/onboarding/address-search';
import { PRACTICE_CONFIG } from '@/config/practice';

export default function OnboardingAddressScreen() {
  const router = useRouter();
  const keyboard = useAuthKeyboard();
  const [mode, setMode] = useState<'search' | 'confirm'>('search');
  const [query, setQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [headerHeight, setHeaderHeight] = useState(0);
  const reduceMotion = useReducedMotion();
  const headerProgress = useSharedValue(0);
  const compactSearch = mode === 'search' && (searchFocused || query.length > 0);
  useEffect(() => {
    headerProgress.value = withTiming(compactSearch ? 1 : 0, {
      duration: reduceMotion ? 0 : 240,
      easing: Easing.out(Easing.cubic),
    });
  }, [compactSearch, headerProgress, reduceMotion]);
  const headerMotion = useAnimatedStyle(() => ({
    ...(headerHeight > 0 ? { height: headerHeight * (1 - headerProgress.value) } : {}),
    marginBottom: 36 * (1 - headerProgress.value),
    opacity: 1 - headerProgress.value,
    overflow: 'hidden',
  }));
  const [results, setResults] = useState<AddressSuggestion[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const searchGeneration = useRef(0);
  useEffect(
    () => () => {
      searchGeneration.current++;
    },
    []
  );
  const [postcode, setPostcode] = useState('');
  const [addressLine1, setAddressLine1] = useState('');
  const [addressLine2, setAddressLine2] = useState('');
  const [city, setCity] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const setAddress = useOnboardingStore((s) => s.setAddress);

  const runSearch = async () => {
    if (!query.trim() || searching) return;
    const generation = ++searchGeneration.current;
    setSearching(true);
    setSearchError(null);
    let timeout: ReturnType<typeof setTimeout> | undefined;
    try {
      const found = await Promise.race([
        searchUkAddresses(query),
        new Promise<never>((_, reject) => {
          timeout = setTimeout(() => reject(new Error('timeout')), 12000);
        }),
      ]);
      if (generation !== searchGeneration.current) return;
      setResults(found);
      if (!found.length)
        setSearchError('No UK addresses found. Try a postcode or enter your address manually.');
    } catch {
      if (generation === searchGeneration.current)
        setSearchError('Address search is unavailable. Try again or enter your address manually.');
    } finally {
      clearTimeout(timeout);
      if (generation === searchGeneration.current) setSearching(false);
    }
  };
  const openConfirmation = (address?: AddressSuggestion) => {
    searchGeneration.current++;
    setSearching(false);
    Keyboard.dismiss();
    if (address) {
      setPostcode(address.postcode);
      setAddressLine1(address.addressLine1);
      setAddressLine2(address.addressLine2);
      setCity(address.city);
    } else if (normalisePostcode(query)) setPostcode(normalisePostcode(query)!);
    setErrors({});
    setMode('confirm');
  };

  const handleNext = () => {
    const errs: Record<string, string> = {};
    const cleanPostcode = normalisePostcode(postcode);
    if (!postcode.trim()) errs.postcode = 'Postcode is required.';
    else if (!cleanPostcode) errs.postcode = 'Enter a UK postcode, like SW1A 1AA.';
    if (!addressLine1.trim()) errs.addressLine1 = 'Address line 1 is required.';
    if (!city.trim()) errs.city = 'City is required.';

    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      return;
    }

    setAddress({
      postcode: cleanPostcode ?? postcode.trim().toUpperCase(),
      addressLine1: addressLine1.trim(),
      addressLine2: addressLine2.trim(),
      city: city.trim(),
    });
    router.push('/onboarding/medical-history');
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.flex}
      >
        <View key={mode} style={styles.topNav}>
          <FlowHeader
            controlStyle={authFormStyles.control}
            iconSize={24}
            onBack={() => (mode === 'confirm' ? setMode('search') : router.back())}
            insetHandled
          />
        </View>

        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Animated.View
            style={headerMotion}
            accessibilityElementsHidden={compactSearch}
            importantForAccessibility={compactSearch ? 'no-hide-descendants' : 'auto'}
          >
            <View
              style={styles.header}
              onLayout={(event) => setHeaderHeight(event.nativeEvent.layout.height)}
            >
              <ThemedText variant="largeTitle" style={[authFormStyles.formTitle, styles.title]}>
                {mode === 'search' ? 'Enter your address' : 'Confirm your address'}
              </ThemedText>
              <ThemedText variant="subhead" style={styles.subtitle}>
                {mode === 'search'
                  ? 'For your dental record and van coverage.'
                  : 'Check your home address before continuing.'}
              </ThemedText>
            </View>
          </Animated.View>

          {mode === 'search' ? (
            <View style={styles.form}>
              <Input
                label="Search address or postcode"
                placeholder=""
                value={query}
                onChangeText={(value) => {
                  searchGeneration.current++;
                  setSearching(false);
                  setQuery(value);
                  setResults([]);
                  setSearchError(null);
                }}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => setSearchFocused(false)}
                submitBehavior="submit"
                returnKeyType="search"
                onSubmitEditing={() => void runSearch()}
                autoCorrect={false}
                fieldStyle={styles.searchField}
                leftSlot={
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Search addresses"
                    onPress={() => void runSearch()}
                    accessibilityState={{ busy: searching, disabled: searching }}
                    disabled={searching}
                    hitSlop={8}
                  >
                    <AppIcon name="search" size={24} color={colors.secondaryLabel} />
                  </Pressable>
                }
                rightSlot={
                  query ? (
                    <View style={styles.searchControls}>
                      <View style={styles.loaderSlot}>
                        {searching && (
                          <ActivityIndicator
                            size="small"
                            color={colors.ink}
                            accessibilityLabel="Searching addresses"
                          />
                        )}
                      </View>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="Clear address search"
                        hitSlop={8}
                        onPress={() => {
                          searchGeneration.current++;
                          setSearching(false);
                          setQuery('');
                          setResults([]);
                          setSearchError(null);
                        }}
                        style={styles.clearSearch}
                      >
                        <AppIcon name="close" size={16} color={colors.onInk} />
                      </Pressable>
                    </View>
                  ) : undefined
                }
              />
              {searchError && (
                <ThemedText variant="subhead" accessibilityRole="alert">
                  {searchError}
                </ThemedText>
              )}
              {results.length > 0 && (
                <Animated.View
                  entering={FadeIn.duration(180).reduceMotion(ReduceMotion.System)}
                  layout={LinearTransition.duration(220)
                    .easing(Easing.out(Easing.cubic))
                    .reduceMotion(ReduceMotion.System)}
                  style={[styles.results, searching && styles.pendingResults]}
                  accessibilityState={{ busy: searching }}
                  accessibilityLiveRegion="polite"
                >
                  {results.map((address) => (
                    <Pressable
                      key={[address.addressLine1, address.city, address.postcode].join('|')}
                      disabled={searching}
                      accessibilityState={{ disabled: searching }}
                      accessibilityRole="button"
                      accessibilityLabel={[address.addressLine1, address.city, address.postcode]
                        .filter(Boolean)
                        .join(', ')}
                      onPress={() => openConfirmation(address)}
                      style={styles.result}
                    >
                      <View style={styles.flex}>
                        <ThemedText style={styles.resultTitle}>
                          {address.addressLine1 || address.postcode}
                        </ThemedText>
                        <ThemedText variant="footnote" style={styles.resultSubtitle}>
                          {[
                            address.city,
                            address.addressLine1
                              ? address.postcode
                              : 'Add your house number and street',
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </ThemedText>
                      </View>
                      <AppIcon name="chevronRight" size={20} color={colors.ink} />
                    </Pressable>
                  ))}
                </Animated.View>
              )}
              {!keyboard.visible && (
                <Animated.View
                  layout={LinearTransition.duration(220)
                    .easing(Easing.out(Easing.cubic))
                    .reduceMotion(ReduceMotion.System)}
                >
                  <Button
                    title="Enter address manually"
                    variant="ghost"
                    style={styles.manualButton}
                    onPress={() => openConfirmation()}
                  />
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Go back"
                    style={styles.backLink}
                    onPress={() => router.back()}
                  >
                    <ThemedText style={styles.link}>Go back</ThemedText>
                  </Pressable>
                </Animated.View>
              )}
            </View>
          ) : (
            <View style={[styles.form, styles.confirmForm]}>
              <Input
                label="Address line 1"
                placeholder="House number & street name"
                value={addressLine1}
                error={errors.addressLine1}
                onChangeText={(val) => {
                  setAddressLine1(val);
                  if (errors.addressLine1) setErrors((prev) => ({ ...prev, addressLine1: '' }));
                }}
              />

              <Input
                label="Address line 2 (optional)"
                placeholder="Flat, suite or apartment number"
                value={addressLine2}
                onChangeText={setAddressLine2}
              />

              <Input
                label="Town / city"
                placeholder={`e.g. ${PRACTICE_CONFIG.exampleCity}`}
                value={city}
                error={errors.city}
                onChangeText={(val) => {
                  setCity(val);
                  if (errors.city) setErrors((prev) => ({ ...prev, city: '' }));
                }}
              />

              <Input
                label="UK postcode"
                placeholder={`e.g. ${PRACTICE_CONFIG.examplePostcode}`}
                autoCapitalize="characters"
                value={postcode}
                error={errors.postcode}
                onChangeText={(val) => {
                  setPostcode(val);
                  if (errors.postcode) setErrors((prev) => ({ ...prev, postcode: '' }));
                }}
              />
            </View>
          )}
        </ScrollView>
        {mode === 'confirm' && (
          <View
            style={[
              styles.actions,
              { paddingBottom: keyboard.bottom },
              keyboard.visible && { paddingHorizontal: 0 },
            ]}
          >
            <Button
              title="Confirm and continue"
              size="lg"
              style={[authFormStyles.button, keyboard.visible && authFormStyles.keyboardButton]}
              onPress={handleNext}
            />
          </View>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  confirmForm: { gap: 16 },
  searchField: { borderRadius: controlMetrics.field.searchRadius },
  searchControls: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  loaderSlot: { width: 20, height: 20, alignItems: 'center', justifyContent: 'center' },
  clearSearch: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: colors.secondaryLabel,
    alignItems: 'center',
    justifyContent: 'center',
  },
  results: { marginTop: 12 },
  pendingResults: { opacity: 0.5 },
  result: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 88,
    paddingVertical: 20,
    paddingHorizontal: 16,
  },
  resultTitle: { fontSize: 16, lineHeight: 22, fontWeight: '600', marginBottom: 6 },
  resultSubtitle: { fontSize: 14, lineHeight: 20, color: colors.secondaryLabel },
  manualButton: { borderWidth: 1, borderColor: colors.ink, minHeight: 52, marginTop: 0 },
  backLink: {
    marginTop: spacing.sm,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  link: { color: colors.ink, textDecorationLine: 'underline', fontWeight: '600' },
  actions: {
    backgroundColor: authVisuals.canvas,
    paddingHorizontal: spacing.gutter,
    paddingTop: spacing.xs,
  },
  flex: {
    flex: 1,
  },
  form: {
    gap: spacing.xs,
  },
  header: {
    gap: spacing.xs,
    paddingTop: 4,
  },
  safe: {
    backgroundColor: authVisuals.canvas,
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'flex-start',
    paddingBottom: spacing.lg,
    paddingHorizontal: spacing.gutter,
    paddingTop: spacing.xs,
  },
  subtitle: {
    color: colors.secondaryLabel,
    fontSize: 16,
    lineHeight: 24,
  },
  title: {
    color: colors.label,
    fontSize: 33,
    lineHeight: 36,
    fontWeight: '600',
    letterSpacing: -0.7,
  },
  topNav: {
    zIndex: 1,
    flexShrink: 0,
    backgroundColor: authVisuals.canvas,
    paddingHorizontal: spacing.gutter,
    paddingTop: 0,
    paddingBottom: 0,
  },
});
