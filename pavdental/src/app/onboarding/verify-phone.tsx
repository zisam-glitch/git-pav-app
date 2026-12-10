import { useState } from 'react';
import { Keyboard, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { Button, CountryCodePicker, IconButton, OtpInput, ThemedText } from '@/components';
import { AuthInput, authFormStyles, useAuthKeyboard } from '@/features/auth/auth-form';
import { authVisuals } from '@/features/auth/auth-visuals';
import { accountApi } from '@/features/account/account-api';
import { useAuthStore, useCurrentUser } from '@/features/auth/auth-store';
import { colors, spacing } from '@/theme';
import { DEFAULT_COUNTRY, PHONE_COUNTRIES, toE164 } from '@/features/auth/phone-countries';

/** Longest calling code first, so +1 does not swallow a +1xxx number. */
function splitStoredPhone(stored: string | null | undefined) {
  if (!stored) return { country: DEFAULT_COUNTRY, national: '' };
  const e164 = toE164('', stored);
  const match = [...PHONE_COUNTRIES].sort((a, b) => b.dial.length - a.dial.length).find((c) => e164.startsWith(c.dial));
  return match ? { country: match, national: e164.slice(match.dial.length) } : { country: DEFAULT_COUNTRY, national: stored };
}

/** Verifies the signed-in account's number; never swaps to an SMS-login session. */
export default function VerifyPhoneScreen() {
  const user = useCurrentUser();
  const router = useRouter();
  const client = useQueryClient();
  const keyboard = useAuthKeyboard();
  const [country, setCountry] = useState(() => splitStoredPhone(user?.phone).country);
  const [phone, setPhone] = useState(() => splitStoredPhone(user?.phone).national);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resendAt, setResendAt] = useState(0);

  const send = async () => {
    if (busy || !user) return;
    const number = toE164(country.dial, phone);
    const valid = country.iso === 'GB' ? /^\+447\d{9}$/.test(number) : /^\+[1-9]\d{6,14}$/.test(number);
    if (!valid) { setError(country.iso === 'GB' ? 'Enter a valid UK mobile number.' : 'Enter a valid mobile number.'); return; }
    setBusy(true); setError(null);
    try {
      await accountApi.requestPhoneChange(user.id, number);
      setSentTo(number); setCode(''); setResendAt(Date.now() + 60_000); Keyboard.dismiss();
    } catch { setError('We couldn’t send your code. Please try again.'); }
    finally { setBusy(false); }
  };
  const verify = async () => {
    if (busy || !sentTo || !user) return;
    if (!/^\d{6}$/.test(code)) { setError('Enter the 6-digit code.'); return; }
    setBusy(true); setError(null);
    try {
      await accountApi.verifyPhoneChange(user.id, sentTo, code);
      // A successful authenticated verification is the only way to clear the action.
      useAuthStore.getState().updateUser({ phone: sentTo, phoneVerified: true });
      await client.invalidateQueries({ queryKey: ['patient-profile'] });
      Keyboard.dismiss(); router.replace('/(patient)/(tabs)/home');
    } catch { setError('That code didn’t work. Check it and try again.'); }
    finally { setBusy(false); }
  };
  return <SafeAreaView style={styles.screen} edges={['top']}>
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
        <IconButton icon="close" label="Close phone verification" variant="soft" style={authFormStyles.control} disabled={busy} onPress={() => { Keyboard.dismiss(); router.replace('/(patient)/(tabs)/home'); }} />
        <View style={styles.heading}>
          <ThemedText variant="largeTitle" style={[authFormStyles.formTitle, styles.title]}>{sentTo ? 'We just sent you a code' : 'Verify your phone number'}</ThemedText>
          <ThemedText style={styles.description}>{sentTo ? `Enter the security code we sent by WhatsApp or text to ••••••${sentTo.slice(-4)}.` : 'We’ll send you a code to confirm your number.'}</ThemedText>
        </View>
        {sentTo ? <OtpInput variant="login" label="Phone verification code" value={code} onChange={setCode} disabled={busy} /> : <View style={styles.field}>
          <ThemedText style={styles.label}>Your phone number</ThemedText>
          <View style={styles.phoneRow}><CountryCodePicker value={country} onChange={(next) => { setCountry(next); setError(null); }} disabled={busy} />
            <AuthInput accessibilityLabel="Mobile number" containerStyle={styles.flex} keyboardType="phone-pad" textContentType="telephoneNumber" value={phone} onChangeText={setPhone} disabled={busy} />
          </View>
        </View>}
        {error && <ThemedText accessibilityRole="alert" style={styles.error}>{error}</ThemedText>}
        {sentTo && <View style={styles.actions}>
          <Button title="Resend code" variant="ghost" disabled={busy} onPress={() => { if (Date.now() < resendAt) { setError('Wait a minute before requesting another code.'); return; } void send(); }} />
          <Button title="Change phone number" variant="ghost" disabled={busy} onPress={() => { setSentTo(null); setCode(''); setError(null); }} />
        </View>}
      </ScrollView>
      {/* Sticky footer, as Wise: the action sits at the bottom and rides on top of the keyboard. */}
      <View style={[styles.footer, { paddingBottom: keyboard.bottom }, keyboard.visible && styles.footerOnKeyboard]}>
        <Button title={sentTo ? 'Verify phone number' : 'Send code'} size="lg" style={[authFormStyles.button, keyboard.visible && authFormStyles.keyboardButton]} loading={busy} onPress={sentTo ? verify : send} />
      </View>
    </KeyboardAvoidingView>
  </SafeAreaView>;
}
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: authVisuals.canvas }, flex: { flex: 1 },
  content: { flexGrow: 1, padding: spacing.gutter, gap: 24 },
  // Wise large title 32/38, 16pt below the close circle, lede 16/24 8pt under it.
  heading: { gap: 8, marginTop: -8 },
  title: { fontSize: 32, lineHeight: 38, letterSpacing: -0.8 }, description: { fontSize: 16, lineHeight: 24, color: colors.secondaryLabel },
  field: { gap: 8 }, label: { fontSize: 14, lineHeight: 20, fontWeight: '600' },
  phoneRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  actions: { gap: 8, marginTop: -8 }, error: { color: colors.danger, fontSize: 14, lineHeight: 20 },
  footer: { paddingHorizontal: spacing.gutter, paddingTop: spacing.sm, backgroundColor: authVisuals.canvas },
  footerOnKeyboard: { paddingHorizontal: 0, paddingTop: 0 },
});
