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
          style={styles.choice}
          onPress={() => enter('video')}
        >
          <View style={styles.icon}>
            <AppIcon name="video" size={28} color={colors.label} />
          </View>
          <ThemedText style={styles.choiceTitle}>Book online</ThemedText>
          <ThemedText style={styles.description}>
            Choose a video consultation with a dentist.
          </ThemedText>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Visit a dental van"
          style={styles.choice}
          onPress={() => enter('van')}
        >
          <View style={styles.icon}>
            <AppIcon name="truck" size={28} color={colors.label} />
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
    fontSize: 29,
    lineHeight: 32,
    fontWeight: '600',
    letterSpacing: -0.7,
    color: colors.label,
  },
  subtitle: { fontSize: 17, lineHeight: 24, color: colors.secondaryLabel, marginBottom: 4 },
  choice: {
    backgroundColor: authVisuals.control,
    borderRadius: 16,
    paddingHorizontal: 24,
    paddingTop: 22,
    paddingBottom: 26,
    marginBottom: 8,
    alignItems: 'center',
    gap: 12,
  },
  icon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.alwaysWhite,
    justifyContent: 'center',
    alignItems: 'center',
  },
  choiceTitle: {
    marginTop: 4,
    fontSize: 24,
    lineHeight: 30,
    fontWeight: '600',
    color: colors.label,
    textAlign: 'center',
  },
  description: { fontSize: 15, lineHeight: 22, color: colors.secondaryLabel, textAlign: 'center' },
  explore: { paddingVertical: 16, alignItems: 'center', minHeight: 48 },
  link: {
    fontSize: 16,
    lineHeight: 24,
    fontWeight: '600',
    color: colors.ink,
    textDecorationLine: 'underline',
  },
});
