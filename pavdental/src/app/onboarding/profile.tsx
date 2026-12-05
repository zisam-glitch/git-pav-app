import {
  ResidenceCountryField,
  type ResidenceCountry,
} from '@/features/onboarding/residence-country-field';
import { authVisuals } from '@/features/auth/auth-visuals';
import { AuthInput as Input, authFormStyles, useAuthKeyboard } from '@/features/auth/auth-form';
import { isPlausiblePhone } from '@/features/onboarding/validation';
import { BirthDateFields } from '@/features/onboarding/birth-date-fields';
import { parseDob } from '@/features/onboarding/dob';
import { useState } from 'react';
import {
  View,
  StyleSheet,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { ThemedText, Button, FlowHeader } from '@/components';
import { colors, spacing } from '@/theme';
import { useOnboardingStore } from '@/features/onboarding/onboarding-store';

export default function OnboardingProfileScreen() {
  const router = useRouter();
  const keyboard = useAuthKeyboard();
  const [residenceCountry, setResidenceCountry] = useState<ResidenceCountry | ''>('');
  const [dob, setDob] = useState('');
  const [dobError, setDobError] = useState<string | null>(null);
  const [gender, setGender] = useState('');
  const [emergencyContact, setEmergencyContact] = useState('');
  const [emergencyPhone, setEmergencyPhone] = useState('');
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const setProfile = useOnboardingStore((s) => s.setProfile);

  const handleNext = () => {
    const isoDob = parseDob(
      dob
        .split('/')
        .map((part, i) => (i < 2 ? part.padStart(2, '0') : part))
        .join('/')
    );
    if (!isoDob) {
      setDobError('Please enter a real date of birth.');
      return;
    }
    if (!isPlausiblePhone(emergencyPhone)) {
      setPhoneError('Enter a phone number with at least 7 digits, or leave it empty.');
      return;
    }
    setProfile({
      residenceCountry,
      dob: isoDob,
      gender: gender.trim(),
      emergencyContactName: emergencyContact.trim(),
      emergencyContactPhone: emergencyPhone.trim(),
    });
    Keyboard.dismiss();
    router.push('/onboarding/address');
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.flex}
      >
        <View style={styles.topNav}>
          <FlowHeader controlStyle={authFormStyles.control} iconSize={24} insetHandled />
        </View>

        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.header}>
            <ThemedText variant="largeTitle" style={[authFormStyles.formTitle, styles.title]}>
              Tell us about yourself
            </ThemedText>
          </View>

          <View style={styles.form}>
            <ResidenceCountryField value={residenceCountry} onChange={setResidenceCountry} />
            <BirthDateFields
              value={dob}
              error={dobError ?? undefined}
              onChange={(value) => {
                setDob(value);
                setDobError(null);
              }}
            />

            <Input
              label="Gender / pronouns (optional)"
              placeholder="e.g. Female, Male, Non-binary"
              value={gender}
              onChangeText={setGender}
            />

            {/* Wise splits long forms with a grey section label over a hairline. */}
            <View style={styles.section}>
              <ThemedText variant="overline">Emergency contact</ThemedText>
            </View>

            <Input
              label="Emergency contact name"
              placeholder="Next of kin or contact"
              value={emergencyContact}
              onChangeText={setEmergencyContact}
            />

            <Input
              label="Emergency contact phone"
              placeholder="+44 7123 456789"
              keyboardType="phone-pad"
              value={emergencyPhone}
              error={phoneError ?? undefined}
              onChangeText={(v) => {
                setEmergencyPhone(v);
                if (phoneError) setPhoneError(null);
              }}
            />
          </View>
        </ScrollView>
        <View
          style={[
            styles.actions,
            { paddingBottom: keyboard.bottom },
            keyboard.visible && { paddingHorizontal: 0 },
          ]}
        >
          <Button
            title="Continue to address"
            size="lg"
            style={[authFormStyles.button, keyboard.visible && authFormStyles.keyboardButton]}
            onPress={handleNext}
          />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  actions: {
    backgroundColor: authVisuals.canvas,
    paddingHorizontal: spacing.gutter,
    paddingVertical: spacing.xs,
  },
  flex: {
    flex: 1,
  },
  form: {
    gap: spacing.md,
  },
  header: {
    gap: spacing.xs,
    marginBottom: spacing.md,
    marginTop: spacing.xxs,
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
    paddingTop: spacing.xxs,
  },
  section: {
    borderBottomColor: colors.separator,
    borderBottomWidth: StyleSheet.hairlineWidth * 2,
    marginTop: spacing.xs,
    paddingBottom: spacing.xs,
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
