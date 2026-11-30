import { useState, useMemo, useRef } from 'react';
import {
  View,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  Keyboard,
  ScrollView,
  Pressable,
  Linking,
  TextInput,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { ThemedText, Button, IconButton, AppIcon } from '@/components';
import { colors, spacing, radius, controlMetrics } from '@/theme';
import { AuthInput as Input, authFormStyles, useAuthKeyboard } from '@/features/auth/auth-form';
import { authVisuals } from '@/features/auth/auth-visuals';
import { authApi } from '@/features/auth/auth-api';
import {
  passwordLengthProblem,
  passwordMeter,
  PASSWORD_HINT,
} from '@/features/auth/password-rules';
import {
  authErrorCode,
  friendlyAuthMessage,
  parseVerificationEmailStatus,
} from '@/features/auth/auth-errors';
import { LEGAL_URLS } from '@/config/legal';

export default function SignUpScreen() {
  const router = useRouter();
  const keyboard = useAuthKeyboard();
  const lastNameRef = useRef<TextInput>(null);
  const params = useLocalSearchParams<{ email?: string }>();
  const [step, setStep] = useState(0);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState(params.email || '');
  const [phone, setPhone] = useState('');
  const [referralCode, setReferralCode] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [alreadyRegistered, setAlreadyRegistered] = useState(false);
  const [loading, setLoading] = useState(false);

  const passwordStrength = useMemo(() => {
    const { level, label } = passwordMeter(password);
    const color =
      level === 3
        ? colors.success
        : level === 2
          ? colors.warning
          : level === 1
            ? colors.danger
            : colors.separator;
    return { level, label, color };
  }, [password]);

  const continueRegistration = () => {
    if (loading) return;
    setError(null);
    if (step === 0 && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    if (step === 1 && (!firstName.trim() || !lastName.trim())) {
      setError('Please enter your first and last name.');
      return;
    }
    Keyboard.dismiss();
    setStep(step + 1);
  };

  const handleRegister = async () => {
    if (loading) return;
    if (!firstName.trim() || !lastName.trim() || !email.trim() || !password) {
      setError('Please fill out all required fields.');
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }

    const lengthProblem = passwordLengthProblem(password);
    if (lengthProblem) {
      setError(lengthProblem);
      return;
    }

    try {
      setLoading(true);
      setError(null);

      // Call backend API to create account
      const created = await authApi.register(
        email.trim(),
        password,
        firstName.trim(),
        lastName.trim(),
        phone.trim() || undefined,
        referralCode.trim() || undefined
      );

      // Navigate to email verification screen
      router.push({
        pathname: '/(auth)/verify-email',
        params: {
          email: email.trim(),
          sent: parseVerificationEmailStatus(created?.verificationEmail) ?? '',
        },
      });
    } catch (err: unknown) {
      setAlreadyRegistered(authErrorCode(err) === 'EMAIL_REGISTERED');
      setError(friendlyAuthMessage(err, 'Registration failed. Please try again.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.flex}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          showsVerticalScrollIndicator={false}
        >
          {/* Top Bar with circular back button */}
          <View style={styles.topNav}>
            <IconButton
              icon={step === 0 ? 'close' : 'arrowLeft'}
              label="Go back"
              variant="soft"
              size={step === 0 ? 28 : 24}
              style={authFormStyles.control}
              disabled={loading}
              onPress={() => {
                if (step > 0) {
                  setStep(step - 1);
                  setError(null);
                } else router.back();
              }}
            />
          </View>

          <View style={styles.header}>
            <ThemedText
              testID="registration-heading"
              variant="largeTitle"
              style={[styles.title, authFormStyles.title]}
            >
              {
                [
                  'Enter your email address',
                  "What's your name?",
                  'Your contact details',
                  'Create a password',
                ][step]
              }
            </ThemedText>
          </View>

          {error ? (
            <View style={styles.errorBox} accessibilityRole="alert">
              <ThemedText variant="caption" style={styles.errorText}>
                {error}
              </ThemedText>
              {alreadyRegistered ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Sign in with this email"
                  onPress={() =>
                    router.push({ pathname: '/(auth)/sign-in', params: { email: email.trim() } })
                  }
                >
                  <ThemedText variant="caption" style={styles.errorLink}>
                    Sign in with this email
                  </ThemedText>
                </Pressable>
              ) : null}
            </View>
          ) : null}

          <View style={styles.form}>
            {step === 1 && (
              <View style={styles.row}>
                <View style={styles.flex}>
                  <Input
                    label="First name"
                    textContentType="givenName"
                    autoComplete="given-name"
                    autoCorrect={false}
                    returnKeyType="next"
                    submitBehavior="submit"
                    onSubmitEditing={() => lastNameRef.current?.focus()}
                    value={firstName}
                    onChangeText={(val) => {
                      setFirstName(val);
                      if (error) {
                        setError(null);
                        setAlreadyRegistered(false);
                      }
                    }}
                  />
                </View>
                <View style={styles.flex}>
                  <Input
                    label="Last name"
                    inputRef={lastNameRef}
                    textContentType="familyName"
                    autoComplete="family-name"
                    autoCorrect={false}
                    returnKeyType="next"
                    onSubmitEditing={continueRegistration}
                    value={lastName}
                    onChangeText={(val) => {
                      setLastName(val);
                      if (error) {
                        setError(null);
                        setAlreadyRegistered(false);
                      }
                    }}
                  />
                </View>
              </View>
            )}

            {step === 0 && (
              <Input
                label="Your email"
                accessibilityLabel="Email address"
                returnKeyType="next"
                onSubmitEditing={continueRegistration}
                textContentType="emailAddress"
                autoCorrect={false}
                keyboardType="email-address"
                autoCapitalize="none"
                autoComplete="email"
                value={email}
                onChangeText={(val) => {
                  setEmail(val);
                  if (error) {
                    setError(null);
                    setAlreadyRegistered(false);
                  }
                }}
              />
            )}

            {step === 2 && (
              <>
                <View style={styles.phoneSection}>
                  <ThemedText variant="footnote" style={styles.phoneLabel}>
                    UK mobile number (optional)
                  </ThemedText>
                  <View style={styles.phoneRow}>
                    <View
                      style={styles.countryCode}
                      accessible
                      accessibilityLabel="Country code plus 44"
                    >
                      <ThemedText>+44</ThemedText>
                    </View>
                    <Input
                      accessibilityLabel="UK mobile number (optional)"
                      containerStyle={styles.flex}
                      keyboardType="number-pad"
                      textContentType="telephoneNumber"
                      autoComplete="tel"
                      value={phone.replace(/^\+44\s?/, '')}
                      onChangeText={(value) => {
                        setPhone(
                          value
                            ? value.startsWith('+')
                              ? value
                              : `+44${value.replace(/^0/, '')}`
                            : ''
                        );
                        setError(null);
                        setAlreadyRegistered(false);
                      }}
                    />
                  </View>
                </View>

                <Input
                  label="Referral code (optional)"
                  autoCapitalize="characters"
                  autoCorrect={false}
                  value={referralCode}
                  onChangeText={(val) => {
                    setReferralCode(val);
                    if (error) {
                      setError(null);
                      setAlreadyRegistered(false);
                    }
                  }}
                />
              </>
            )}
            {step === 3 && (
              <>
                <Input
                  label="Password"
                  textContentType="newPassword"
                  autoComplete="new-password"
                  autoCorrect={false}
                  returnKeyType="go"
                  onSubmitEditing={handleRegister}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  value={password}
                  onChangeText={(val) => {
                    setPassword(val);
                    if (error) {
                      setError(null);
                      setAlreadyRegistered(false);
                    }
                  }}
                  rightSlot={
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
                      onPress={() => setShowPassword((prev) => !prev)}
                      hitSlop={8}
                    >
                      <AppIcon
                        name={showPassword ? 'eyeOff' : 'eye'}
                        size={20}
                        color={colors.ink}
                      />
                    </Pressable>
                  }
                />

                <ThemedText variant="caption" style={styles.passwordHint}>
                  {PASSWORD_HINT}
                </ThemedText>
                {/* Neo Financial 3-segment password strength indicator */}
                {password.length > 0 ? (
                  <View style={styles.strengthContainer}>
                    <View style={styles.strengthBars}>
                      {[1, 2, 3].map((bar) => (
                        <View
                          key={bar}
                          style={[
                            styles.strengthBar,
                            {
                              backgroundColor:
                                bar <= passwordStrength.level
                                  ? passwordStrength.color
                                  : colors.separator,
                            },
                          ]}
                        />
                      ))}
                    </View>
                    <ThemedText
                      variant="caption"
                      style={[styles.strengthLabel, { color: passwordStrength.color }]}
                    >
                      {passwordStrength.label}
                    </ThemedText>
                  </View>
                ) : null}
              </>
            )}
          </View>
        </ScrollView>

        <View
          style={[
            styles.actions,
            { paddingBottom: keyboard.bottom },
            keyboard.visible && styles.keyboardActions,
          ]}
        >
          {(step === 0 || step === 3) && (
            <View style={styles.legalNotice}>
              <ThemedText variant="caption" style={styles.legalText}>
                By creating an account, you agree to our{' '}
                <ThemedText
                  variant="caption"
                  style={styles.legalLink}
                  accessibilityRole="link"
                  onPress={() => Linking.openURL(LEGAL_URLS.terms).catch(() => {})}
                >
                  Terms of service
                </ThemedText>{' '}
                and acknowledge our{' '}
                <ThemedText
                  variant="caption"
                  style={styles.legalLink}
                  accessibilityRole="link"
                  onPress={() => Linking.openURL(LEGAL_URLS.privacy).catch(() => {})}
                >
                  Privacy notice
                </ThemedText>
                .
              </ThemedText>
            </View>
          )}

          <Button
            testID="sign-up-submit"
            title={step === 3 ? 'Create account' : 'Continue'}
            size="lg"
            style={[authFormStyles.button, keyboard.visible && authFormStyles.keyboardButton]}
            loading={loading}
            onPress={step === 3 ? handleRegister : continueRegistration}
          />

          {step === 0 && !keyboard.visible && (
            <View style={styles.footerRow}>
              <ThemedText variant="subhead" style={styles.footerLabel}>
                Already registered?{' '}
              </ThemedText>
              <Pressable
                accessibilityRole="link"
                accessibilityLabel="Sign in"
                onPress={() => router.push('/(auth)/sign-in')}
              >
                <ThemedText variant="subhead" style={styles.footerLink}>
                  Sign in
                </ThemedText>
              </Pressable>
            </View>
          )}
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
    gap: spacing.sm,
  },
  phoneSection: { gap: spacing.xxs },
  phoneLabel: { color: colors.label, fontWeight: '600' },
  phoneRow: { flexDirection: 'row', gap: spacing.sm },
  countryCode: {
    width: 76,
    minHeight: controlMetrics.field.height,
    borderWidth: controlMetrics.field.focusBorderWidth,
    borderColor: colors.ink,
    borderRadius: controlMetrics.field.radius,
    borderCurve: "continuous",
    alignItems: 'center',
    justifyContent: 'center',
  },
  keyboardActions: { paddingHorizontal: 0, paddingTop: 0 },
  errorBox: {
    backgroundColor: 'transparent',
    borderRadius: radius.sm,
    marginBottom: spacing.md,
    padding: 0,
  },
  errorText: {
    color: colors.danger,
  },
  errorLink: {
    color: colors.danger,
    fontWeight: '700',
    marginTop: spacing.xs,
    textDecorationLine: 'underline',
  },
  flex: {
    flex: 1,
  },
  footerLabel: {
    color: colors.secondaryLabel,
  },
  footerLink: {
    color: colors.info,
    fontWeight: '600',
  },
  footerRow: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: spacing.sm,
  },
  form: {
    gap: spacing.md,
  },
  header: {
    gap: spacing.xs,
    marginBottom: spacing.md,
  },
  topNav: {
    marginBottom: spacing.lg,
  },
  passwordHint: {
    color: colors.secondaryLabel,
    marginBottom: spacing.xs,
  },
  strengthContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: -4,
  },
  strengthBars: {
    flex: 1,
    flexDirection: 'row',
    gap: 6,
    marginRight: spacing.md,
  },
  strengthBar: {
    flex: 1,
    height: 4,
    borderRadius: radius.full,
  },
  strengthLabel: {
    fontWeight: '600',
    minWidth: 50,
    textAlign: 'right',
  },
  row: {
    gap: spacing.md,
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
  title: {
    fontSize: 30,
    lineHeight: 34,
    fontWeight: '600',
    color: colors.label,
  },
  legalNotice: {
    marginBottom: spacing.sm,
    marginTop: spacing.xs,
    paddingHorizontal: spacing.gutter,
  },
  legalText: {
    color: colors.secondaryLabel,
    textAlign: 'center',
    fontSize: 12,
    lineHeight: 16,
  },
  legalLink: {
    color: colors.info,
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
});
