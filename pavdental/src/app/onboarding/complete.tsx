import { View, StyleSheet, ScrollView, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { ThemedText, AppIcon, IconButton } from '@/components';
import { colors, spacing } from '@/theme';
import { authFormStyles } from '@/features/auth/auth-form';
import { authVisuals } from '@/features/auth/auth-visuals';
import { useAuthStore } from '@/features/auth/auth-store';

export default function OnboardingCompleteScreen() {
  const router = useRouter();
  const { user, accessToken } = useAuthStore();
  const enter = (destination: 'home' | 'video' | 'van') => {
    if (!user || !accessToken) {
      router.replace('/(auth)/sign-in');
      return;
    }
    if (destination === 'home') router.replace('/(patient)/(tabs)/home');
    else router.replace(`/(patient)/booking/service-catalog?channel=${destination}` as never);
  };
  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.nav}>
        <IconButton
          icon="close"
          size={28}
          style={authFormStyles.control}
          label="Explore Pav Dental"
          onPress={() => enter('home')}
        />
      </View>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <ThemedText accessibilityRole="header" style={styles.title}>
          {'What would you like to\ndo first?'}
        </ThemedText>
        <ThemedText style={styles.subtitle}>
          Choose how to get started. You can do everything else later.
        </ThemedText>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Book online"
          style={({ pressed }) => [styles.choice, pressed && styles.pressed]}
          onPress={() => enter('video')}
        >
          <View style={styles.icon}>
            <AppIcon name="video" size={24} color={colors.ink} />
          </View>
          <ThemedText style={styles.choiceTitle}>Book online</ThemedText>
          <ThemedText style={styles.description}>
            Choose a video consultation with a dentist.
          </ThemedText>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Visit a dental van"
          style={({ pressed }) => [styles.choice, pressed && styles.pressed]}
          onPress={() => enter('van')}
        >
          <View style={styles.icon}>
            <AppIcon name="truck" size={24} color={colors.ink} />
          </View>
          <ThemedText style={styles.choiceTitle}>Visit a dental van</ThemedText>
          <ThemedText style={styles.description}>
            Find a mobile dental van and book your visit.
          </ThemedText>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Explore Pav Dental"
          style={styles.explore}
          onPress={() => enter('home')}
        >
          <ThemedText style={styles.link}>Take a look around first</ThemedText>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}
const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: authVisuals.canvas },
  nav: { paddingHorizontal: spacing.gutter, paddingTop: 8, paddingBottom: 12 },
  content: { paddingHorizontal: spacing.gutter, paddingTop: 14, paddingBottom: 32, gap: 8 },
  title: {
    fontSize: 32,
    lineHeight: 38,
    fontWeight: '600',
    letterSpacing: -0.8,
    color: colors.label,
  },
  subtitle: { fontSize: 16, lineHeight: 24, color: colors.secondaryLabel, marginBottom: spacing.xs },
  // Wise "What would you like to do first?": grey 16pt-radius cards with a
  // white icon circle, a centred 20pt title and a centred grey line.
  choice: {
    alignItems: 'center',
    backgroundColor: colors.systemBackground,
    borderCurve: 'continuous',
    borderRadius: 16,
    gap: spacing.xs,
    marginTop: spacing.xs,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.lg,
  },
  pressed: { opacity: 0.7 },
  icon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.background,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.xxs,
  },
  choiceTitle: { fontSize: 20, lineHeight: 26, fontWeight: '600', color: colors.label, textAlign: 'center' },
  description: { fontSize: 14, lineHeight: 20, color: colors.secondaryLabel, textAlign: 'center' },
  explore: { paddingVertical: 16, alignItems: 'center', minHeight: 48, marginTop: spacing.xs },
  link: {
    fontSize: 16,
    lineHeight: 24,
    fontWeight: '600',
    color: colors.ink,
    textDecorationLine: 'underline',
  },
});
