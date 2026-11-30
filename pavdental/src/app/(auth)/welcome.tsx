import { useEffect, useRef, useState } from "react";
import {
  AccessibilityInfo,
  Animated,
  Easing,
  View,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Image,
  useWindowDimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Image as ExpoImage } from "expo-image";
import { useFonts } from "expo-font";
import { Stack, useRouter, useLocalSearchParams } from "expo-router";
import { ThemedText, Input, Button, IconButton, AppIcon } from "@/components";
import { colors, spacing, radius } from "@/theme";
import { authApi } from "@/features/auth/auth-api";

const contentMaxWidth = 560;
const welcomePages = [
  {
    label: "Ways to get care",
    title: "Clinic, video or van. Your dental care.",
    artwork: require("../../../assets/welcome-artwork.webp"),
  },
  {
    label: "Prepare for a visit",
    title: "Your next visit starts here.",
    artwork: require("../../../assets/welcome-preparation.webp"),
  },
  {
    label: "Dental van visits",
    title: "Dental care that comes to your area.",
    artwork: require("../../../assets/welcome-van.webp"),
  },
] as const;

function WelcomeIntro() {
  const phase = useRef(new Animated.Value(0)).current;
  const { height, width } = useWindowDimensions();
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    let mounted = true;
    const animation = Animated.sequence([
      Animated.delay(250),
      Animated.timing(phase, {
        toValue: 3, duration: 1600, easing: Easing.inOut(Easing.cubic), useNativeDriver: true,
      }),
      Animated.timing(phase, { toValue: 4, duration: 250, useNativeDriver: true }),
    ]);
    const reveal = (reduceMotion: boolean) => {
      if (!mounted) return;
      if (reduceMotion) {
        setVisible(false);
      } else {
        animation.start(({ finished }) => {
          if (mounted && finished) setVisible(false);
        });
      }
    };
    AccessibilityInfo.isReduceMotionEnabled().then(reveal, () => reveal(true));
    return () => {
      mounted = false;
      animation.stop();
    };
  }, [phase]);

  if (!visible) return null;
  return (
    <Animated.View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[StyleSheet.absoluteFill, styles.splash, {
        opacity: phase.interpolate({ inputRange: [0, 3, 4], outputRange: [1, 1, 0] }),
      }]}
    >
      <Animated.View style={{ opacity: phase.interpolate({ inputRange: [0, 1, 2], outputRange: [1, 1, 0], extrapolate: "clamp" }) }}>
        <Image
          source={require("../../../assets/splash-icon.png")}
          style={styles.splashMark}
          resizeMode="contain"
          accessible={false}
        />
      </Animated.View>
      <Animated.View style={[styles.splashRibbon, {
        width: width * 0.37, height,
        opacity: phase.interpolate({ inputRange: [0, 0.35, 1], outputRange: [0, 0, 1], extrapolate: "clamp" }),
        transform: [
          { translateY: phase.interpolate({ inputRange: [0, 1, 2, 3], outputRange: [height * 0.94, height * 0.76, height * 0.20, 0], extrapolate: "clamp" }) },
          { scale: phase.interpolate({ inputRange: [0, 1, 2, 3], outputRange: [1, 1, 1, 4], extrapolate: "clamp" }) },
        ],
      }]}>
        <ExpoImage source={require("../../../assets/welcome-texture.webp")} style={StyleSheet.absoluteFill} contentFit="cover" />
        <Animated.View style={[styles.ribbonCue, {
          opacity: phase.interpolate({ inputRange: [0, 2, 3], outputRange: [1, 1, 0], extrapolate: "clamp" }),
        }]}>
          <AppIcon name="arrowUp" color={colors.ink} size={68} />
        </Animated.View>
      </Animated.View>
    </Animated.View>
  );
}

export default function WelcomeScreen() {
  const router = useRouter();
  const { emailEntry } = useLocalSearchParams<{ emailEntry?: string }>();
  const [fontsLoaded, fontError] = useFonts({ WiseHeavy: require("../../../assets/wise-sans-heavy.ttf") });
  const { height } = useWindowDimensions();
  const artworkHeight = Math.min(height * 0.34, 350);
  const requestVersion = useRef(0);
  const [pageIndex, setPageIndex] = useState(0);
  const page = welcomePages[pageIndex];
  const [showEmailSheet, setShowEmailSheet] = useState(emailEntry === "1");
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const closeEmail = () => {
    requestVersion.current += 1;
    setLoading(false);
    setError(null);
    setShowEmailSheet(false);
  };

  const handleContinueWithEmail = async () => {
    if (loading) return;
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setError("Please enter your email address.");
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(trimmedEmail)) {
      setError("Please enter a valid email address.");
      return;
    }

    const version = ++requestVersion.current;
    try {
      setLoading(true);
      setError(null);

      const result = await authApi.checkEmail(trimmedEmail);
      if (version !== requestVersion.current) return;

      if (result.exists) {
        router.push({
          pathname: "/(auth)/sign-in",
          params: { email: trimmedEmail },
        });
      } else {
        router.push({
          pathname: "/(auth)/sign-up",
          params: { email: trimmedEmail },
        });
      }
    } catch (err) {
      if (version === requestVersion.current) {
        setError(err instanceof Error ? err.message : "Could not verify email. Please try again.");
      }
    } finally {
      if (version === requestVersion.current) setLoading(false);
    }
  };

  if (!fontsLoaded && !fontError) return <View style={[styles.container, { backgroundColor: colors.accent }]} />;

  return (
    <SafeAreaView style={styles.container}>
      <Stack.Screen options={{ headerShown: false }} />
      <KeyboardAvoidingView
        behavior={Platform.OS === "android" ? "height" : undefined}
        style={styles.flex}
      >
        <ScrollView
          automaticallyAdjustKeyboardInsets={Platform.OS === "ios"}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          {showEmailSheet ? (
            <>
              <View style={styles.back}>
                <IconButton icon="close" label="Back to welcome" onPress={closeEmail} />
              </View>
              <ThemedText variant="largeTitle" accessibilityRole="header">
                Enter your email address
              </ThemedText>
              <Input
                label="Email address"
                placeholder="name@example.com"
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="email"
                autoFocus
                returnKeyType="go"
                value={email}
                error={error ?? undefined}
                disabled={loading}
                onSubmitEditing={handleContinueWithEmail}
                onChangeText={(value) => {
                  setEmail(value);
                  if (error) setError(null);
                }}
              />
              <Button title="Continue" size="lg" variant="primary" loading={loading} onPress={handleContinueWithEmail} />
            </>
          ) : (
            <>
              <View style={styles.pageNavigation}>
                {welcomePages.map(({ label }, index) => (
                  <Pressable
                    key={label}
                    testID={`welcome-page-${index}`}
                    accessibilityRole="button"
                    accessibilityLabel={label}
                    accessibilityState={{ selected: pageIndex === index }}
                    onPress={() => setPageIndex(index)}
                    style={styles.pageTarget}
                  >
                    <View style={[styles.pageTrack, index <= pageIndex && styles.filledTrack]} />
                  </Pressable>
                ))}
              </View>
              <View style={[styles.artwork, { height: artworkHeight }]}>
                <ExpoImage
                  source={page.artwork}
                  style={StyleSheet.absoluteFill}
                  contentFit="contain"
                  accessibilityIgnoresInvertColors
                  accessible={false}
                />
              </View>
              <View style={[styles.intro, { marginTop: height * 0.065 }]}>
                <ThemedText variant="largeTitle" style={styles.title} accessibilityRole="header">
                  {page.title}
                </ThemedText>
              </View>

            </>
          )}
        </ScrollView>
        {!showEmailSheet && (
          <View style={[styles.actions, pageIndex === welcomePages.length - 1 && styles.finalActions]}>
            {pageIndex === welcomePages.length - 1 ? (
              <>
                <Button title="Log in" testID="welcome-login" style={styles.flex} variant="primary" onPress={() => router.push("/(auth)/sign-in")} />
                <Button title="Sign up" testID="welcome-signup" style={styles.flex} onPress={() => router.push("/(auth)/sign-up")} />
              </>
            ) : (
              <>
                <Button title="Get started" testID="welcome-start" onPress={() => setPageIndex((index) => Math.min(index + 1, welcomePages.length - 1))} />
              </>
            )}
          </View>
        )}
      </KeyboardAvoidingView>
      <WelcomeIntro />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  actions: {
    gap: spacing.xs,
    alignSelf: "center",
    width: "100%",
    maxWidth: contentMaxWidth,
    paddingHorizontal: 24,
    paddingBottom: spacing.lg,
  },
  finalActions: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  back: {
    alignSelf: "flex-start",
  },
  container: {
    backgroundColor: colors.background,
    flex: 1,
  },
  content: {
    alignSelf: "center",
    flexGrow: 1,
    gap: spacing.lg,
    maxWidth: contentMaxWidth,
    padding: spacing.gutter,
    width: "100%",
  },
  flex: {
    flex: 1,
  },
  intro: {
    gap: spacing.sm,
    alignItems: "center",
  },
  pageNavigation: {
    flexDirection: "row",
    gap: 0,
    marginHorizontal: spacing.sm,
  },
  pageTarget: {
    flex: 1,
    minHeight: 44,
    justifyContent: "center",
  },
  pageTrack: {
    backgroundColor: colors.separator,
    borderRadius: radius.full,
    height: 3,
  },
  filledTrack: {
    backgroundColor: colors.ink,
  },
  artwork: {
    marginTop: spacing.lg,
    overflow: "hidden",
  },
  splash: {
    alignItems: "center",
    backgroundColor: colors.accent,
    justifyContent: "center",
  },
  splashMark: {
    width: 94,
    height: 94,
    tintColor: colors.ink,
  },
  splashRibbon: {
    position: "absolute",
    borderRadius: 80,
    overflow: "hidden",
    backgroundColor: colors.ink,
    alignItems: "center",
  },

  ribbonCue: {
    marginTop: spacing.sm,
    alignItems: "center",
    justifyContent: "center",
    width: 124,
    height: 124,
    borderRadius: radius.full,
    backgroundColor: colors.accent,
  },
  title: {
    color: colors.label,
    fontFamily: "WiseHeavy",
    fontSize: 40,
    fontWeight: "normal",
    letterSpacing: -0.7,
    lineHeight: 36,
    textAlign: "center",
    textTransform: "uppercase",
  },
});
