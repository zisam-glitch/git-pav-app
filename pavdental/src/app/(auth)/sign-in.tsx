import { useEffect, useRef, useState } from 'react';
import {
  View,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Pressable,
  TextInput,
  Keyboard,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { ThemedText, Input, Button, IconButton, AppIcon, bottomSpace } from '@/components';
import { colors, spacing, radius } from '@/theme';
import { authApi } from '@/features/auth/auth-api';
import { authVisuals } from '@/features/auth/auth-visuals';

export default function SignInScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ email?: string }>();
  const [email, setEmail] = useState(params.email || '');
  const [passwordStep, setPasswordStep] = useState(false);
  const [unknownEmail, setUnknownEmail] = useState(false);
  const lookupVersion = useRef(0);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const passwordRef = useRef<TextInput>(null);
  const [showDemo, setShowDemo] = useState(false);
  const [mfaCode, setMfaCode] = useState('');
  const [codeSent, setCodeSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [keyboardVisible, setKeyboardVisible] = useState(Keyboard.isVisible());

  useEffect(() => {
    const show = Keyboard.addListener('keyboardWillShow', () => setKeyboardVisible(true));
    const hide = Keyboard.addListener('keyboardWillHide', () => setKeyboardVisible(false));
    const didShow = Keyboard.addListener('keyboardDidShow', () => setKeyboardVisible(true));
    const didHide = Keyboard.addListener('keyboardDidHide', () => setKeyboardVisible(false));
    return () => {
      show.remove();
      hide.remove();
      didShow.remove();
      didHide.remove();
    };
  }, []);

  useEffect(
    () => () => {
      lookupVersion.current += 1;
    },
    []
  );

  const changeEmail = () => {
    lookupVersion.current += 1;
    setPasswordStep(false);
    setPassword('');
    setMfaCode('');
    setCodeSent(false);
    setError(null);
    setLoading(false);
  };

  const handleContinue = async () => {
    if (loading) return;
    const address = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) {
      setError('Please enter a valid email address.');
      return;
    }
    const version = ++lookupVersion.current;
    setLoading(true);
    setError(null);
    setUnknownEmail(false);
    try {
      const result = await authApi.checkEmail(address);
      if (version !== lookupVersion.current) return;
      if (result.exists) {
        setEmail(address);
        setPasswordStep(true);
      } else {
        setUnknownEmail(true);
        setError("We couldn't find an account with this email.");
      }
    } catch (err: any) {
      if (version === lookupVersion.current) {
        setError(err?.message || 'Could not check your email. Please try again.');
      }
    } finally {
      if (version === lookupVersion.current) setLoading(false);
    }
  };

  const handleSignIn = async () => {
    if (loading || !passwordStep) return;
    if (!email.trim() || !password) {
      setError('Please enter your email and password.');
      return;
    }

    if (codeSent && mfaCode.trim().length < 6) {
      setError('Enter the 6-digit security code we sent you.');
      return;
    }

    try {
      setLoading(true);
      setError(null);
      const result = await authApi.signIn(
        email.trim(),
        password,
        codeSent ? mfaCode.trim() : undefined
      );
      if (result?.mfaRequired) setCodeSent(true);
      // Otherwise route protection in (auth)/_layout redirects on auth state change
    } catch (err: any) {
      setError(err?.message || 'Invalid email or password. Please try again.');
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
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: keyboardVisible ? spacing.md : bottomSpace(insets.bottom, spacing.lg) },
          ]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          showsVerticalScrollIndicator={false}
        >
          {/* Small close control, aligned with the form gutter. */}
          <View style={styles.topNav}>
            <IconButton
              icon={passwordStep ? 'arrowLeft' : 'close'}
              label={passwordStep ? 'Back to email' : 'Close login'}
              variant="soft"
              size={28}
              style={styles.closeButton}
              onPress={() => {
                if (passwordStep) changeEmail();
                else {
                  lookupVersion.current += 1;
                  router.back();
                }
              }}
            />
          </View>

          <View style={styles.header}>
            <ThemedText
              variant="largeTitle"
              style={styles.title}
              onLongPress={__DEV__ ? () => setShowDemo((shown) => !shown) : undefined}
            >
              Log in
            </ThemedText>
          </View>

          {error ? (
            <View style={styles.errorBox} accessibilityRole="alert">
              <ThemedText variant="caption" style={styles.errorText}>
                {error}
              </ThemedText>
            </View>
          ) : null}

          {/* Quick Demo Role Fillers — development only */}
          {__DEV__ && showDemo ? (
            <View style={styles.demoRow}>
              <ThemedText variant="caption" style={styles.demoLabel}>
                Demo 1-tap fill:
              </ThemedText>
              <View style={styles.demoPills}>
                {[
                  { label: 'Patient', email: 'patient@pavdental.com' },
                  { label: 'Clinician', email: 'doctor@pavdental.com' },
                  { label: 'Van Operator', email: 'van@pavdental.com' },
                ].map((role) => (
                  <Pressable
                    key={role.label}
                    accessibilityRole="button"
                    accessibilityLabel={`Fill demo credentials for ${role.label}`}
                    onPress={() => {
                      setEmail(role.email);
                      setPassword('Password123!');
                      setPasswordStep(true);
                      if (error) setError(null);
                    }}
                    style={styles.demoPill}
                  >
                    <ThemedText variant="caption" style={styles.demoPillText}>
                      {role.label}
                    </ThemedText>
                  </Pressable>
                ))}
              </View>
            </View>
          ) : null}

          <View style={styles.form}>
            {!passwordStep ? (
              <Input
                testID="sign-in-email"
                label="Your email"
                fieldStyle={styles.field}
                textStyle={styles.inputText}
                returnKeyType="next"
                submitBehavior="submit"
                onSubmitEditing={handleContinue}
                disabled={loading}
                keyboardType="email-address"
                autoCapitalize="none"
                autoComplete="email"
                autoCorrect={false}
                textContentType="emailAddress"
                value={email}
                onChangeText={(text) => {
                  setEmail(text);
                  setCodeSent(false);
                  setUnknownEmail(false);
                  if (error) setError(null);
                }}
              />
            ) : (
              <View style={styles.emailSummary}>
                <ThemedText style={styles.emailAddress}>{email}</ThemedText>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Change email"
                  onPress={changeEmail}
                  style={styles.changeEmail}
                >
                  <ThemedText style={styles.changeEmailText}>Change</ThemedText>
                </Pressable>
              </View>
            )}

            {passwordStep ? (
              <Input
                testID="sign-in-password"
                label="Password"
                fieldStyle={styles.field}
                textStyle={styles.inputText}
                inputRef={passwordRef}
                autoFocus
                textContentType="password"
                autoComplete="current-password"
                autoCorrect={false}
                returnKeyType="go"
                onSubmitEditing={handleSignIn}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                value={password}
                onChangeText={(text) => {
                  setPassword(text);
                  if (error) setError(null);
                }}
                rightSlot={
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
                    onPress={() => setShowPassword((prev) => !prev)}
                    hitSlop={8}
                  >
                    <AppIcon name={showPassword ? 'eyeOff' : 'eye'} size={20} color={colors.ink} />
                  </Pressable>
                }
              />
            ) : null}

            {passwordStep && codeSent ? (
              <Input
                label="Security code"
                placeholder="6-digit code"
                keyboardType="number-pad"
                autoComplete="one-time-code"
                textContentType="oneTimeCode"
                maxLength={6}
                value={mfaCode}
                onChangeText={(text) => {
                  setMfaCode(text);
                  if (error) setError(null);
                }}
                hint="We've sent a code to your phone or email."
              />
            ) : null}

            <Button
              testID="sign-in-submit"
              title={!passwordStep ? 'Continue' : codeSent ? 'Verify and sign in' : 'Log in'}
              size="lg"
              loading={loading}
              onPress={passwordStep ? handleSignIn : handleContinue}
            />
            {unknownEmail && !passwordStep ? (
              <Button
                title="Create an account"
                variant="secondary"
                onPress={() =>
                  router.push({ pathname: '/(auth)/sign-up', params: { email: email.trim() } })
                }
              />
            ) : null}
            {passwordStep ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Trouble logging in?"
                onPress={() => router.push('/(auth)/forgot')}
                style={styles.forgotPassPressable}
              >
                <ThemedText variant="headline" style={styles.forgotText}>
                  Trouble logging in?
                </ThemedText>
              </Pressable>
            ) : null}
          </View>

          <View style={styles.actions}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Or log in with a text code"
              onPress={() => router.push('/(auth)/otp')}
              style={styles.textCodePressable}
            >
              <ThemedText variant="headline" style={styles.textCodeText}>
                Or log in with a text code
              </ThemedText>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  actions: {
    marginTop: 'auto',
    paddingTop: spacing.lg,
  },
  demoLabel: {
    color: colors.secondaryLabel,
    fontWeight: '600',
  },
  demoPill: {
    backgroundColor: colors.inkSubtle,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
  },
  demoPillText: {
    fontWeight: '700',
  },
  demoPills: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  demoRow: {
    gap: spacing.xxs,
    marginBottom: spacing.md,
  },
  errorBox: {
    backgroundColor: colors.dangerSubtle,
    borderRadius: radius.sm,
    marginBottom: spacing.md,
    padding: spacing.sm,
  },
  errorText: {
    color: colors.danger,
  },
  flex: {
    flex: 1,
  },
  forgotPassPressable: {
    marginTop: -spacing.xs,
    alignSelf: 'center',
    minHeight: 44,
    justifyContent: 'center',
  },
  forgotText: {
    color: colors.info,
    textDecorationLine: 'underline',
  },
  form: {
    gap: spacing.md,
  },
  header: {
    marginBottom: spacing.md,
  },
  topNav: {
    marginBottom: spacing.xl,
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
  closeButton: {
    backgroundColor: authVisuals.control,
    width: 40,
    height: 40,
  },
  emailSummary: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  emailAddress: { flex: 1 },
  changeEmail: { minHeight: 44, justifyContent: 'center' },
  changeEmailText: { color: colors.ink, textDecorationLine: 'underline' },
  field: {
    width: '100%',
    borderWidth: 1,
    paddingHorizontal: spacing.md,
    backgroundColor: authVisuals.canvas,
    minHeight: 48,
  },
  inputText: {
    includeFontPadding: false,
    textAlignVertical: 'center',
    paddingVertical: 0,
    // Let the native single-line input center its own font metrics.
    lineHeight: undefined,
    alignSelf: "stretch",
  },
  textCodePressable: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textCodeText: {
    color: colors.ink,
    textAlign: 'center',
  },
  title: {
    color: colors.label,
    fontWeight: '600',
    letterSpacing: -0.7,
  },
});
