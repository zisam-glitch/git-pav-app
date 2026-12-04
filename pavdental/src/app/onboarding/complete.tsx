import { View, StyleSheet, ScrollView, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { ThemedText, AppIcon, IconButton, Illustration } from '@/components';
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
        <Illustration name="accountCreated" size={180} style={styles.art} />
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
            <AppIcon name="video" size={24} color={colors.label} />
          </View>
          <View style={styles.choiceText}>
            <ThemedText style={styles.choiceTitle}>Book online</ThemedText>
            <ThemedText style={styles.description}>
              Choose a video consultation with a dentist.
            </ThemedText>
          </View>
          <AppIcon name="chevronRight" size={20} color={colors.secondaryLabel} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Visit a dental van"
          style={styles.choice}
          onPress={() => enter('van')}
        >
          <View style={styles.icon}>
            <AppIcon name="truck" size={24} color={colors.label} />
          </View>
          <View style={styles.choiceText}>
            <ThemedText style={styles.choiceTitle}>Visit a dental van</ThemedText>
            <ThemedText style={styles.description}>
              Find a mobile dental van and book your visit.
            </ThemedText>
          </View>
          <AppIcon name="chevronRight" size={20} color={colors.secondaryLabel} />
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
  art: {
    alignSelf: 'center',
    marginBottom: spacing.md,
  },
  safe: { flex: 1, backgroundColor: authVisuals.canvas },
  nav: { paddingHorizontal: spacing.gutter, paddingTop: 8, paddingBottom: 12 },
  content: { paddingHorizontal: spacing.gutter, paddingTop: 14, paddingBottom: 32, gap: 8 },
  title: {
    fontSize: 32,
    lineHeight: 38,
    fontWeight: '700',
    letterSpacing: -0.5,
    color: colors.label,
  },
  subtitle: { fontSize: 17, lineHeight: 24, color: colors.secondaryLabel, marginBottom: 4 },
  choice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    minHeight: 72,
    paddingVertical: 12,
  },
  icon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: colors.separator,
    justifyContent: 'center',
    alignItems: 'center',
  },
  choiceText: { flex: 1, gap: 2 },
  choiceTitle: { fontSize: 17, lineHeight: 24, fontWeight: '600', color: colors.label },
  description: { fontSize: 15, lineHeight: 22, color: colors.secondaryLabel },
  explore: { paddingVertical: 16, alignItems: 'center', minHeight: 48 },
  link: {
    fontSize: 16,
    lineHeight: 24,
    fontWeight: '600',
    color: colors.ink,
    textDecorationLine: 'underline',
  },
});
