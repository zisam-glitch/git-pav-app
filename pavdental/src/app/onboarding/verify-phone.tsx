import { useState } from 'react';
import { Keyboard, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { Button, IconButton, OtpInput, ThemedText } from '@/components';
import { AuthInput, authFormStyles, useAuthKeyboard } from '@/features/auth/auth-form';
import { authVisuals } from '@/features/auth/auth-visuals';
import { accountApi } from '@/features/account/account-api';
import { useAuthStore, useCurrentUser } from '@/features/auth/auth-store';
import { colors, spacing } from '@/theme';

/** Verifies the signed-in account's number; never swaps to an SMS-login session. */
export default function VerifyPhoneScreen() {
  const user = useCurrentUser();
  const router = useRouter();
  const client = useQueryClient();
  const keyboard = useAuthKeyboard();
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resendAt, setResendAt] = useState(0);

  const send = async () => {
    if (busy || !user) return;
    const digits = phone.replace(/\D/g, '').replace(/^(44|0)/, '');
    if (!/^7\d{9}$/.test(digits)) { setError('Enter a valid UK mobile number.'); return; }
    const number = '+44' + digits;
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
        <ThemedText variant="largeTitle" style={[authFormStyles.formTitle, styles.title]}>{sentTo ? 'We just sent you an SMS' : 'Verify your phone number'}</ThemedText>
        <ThemedText style={styles.description}>{sentTo ? `Enter the security code we sent to ••••••${sentTo.slice(-4)}.` : 'We’ll send you a code to confirm your number.'}</ThemedText>
        {sentTo ? <OtpInput variant="login" label="Phone verification code" value={code} onChange={setCode} disabled={busy} /> : <View style={styles.field}>
          <ThemedText style={styles.label}>Your phone number</ThemedText>
          <View style={styles.phoneRow}><View style={styles.country}><ThemedText>+44</ThemedText></View>
            <AuthInput accessibilityLabel="UK mobile phone" containerStyle={styles.flex} keyboardType="phone-pad" textContentType="telephoneNumber" value={phone.replace(/^\+44\s?/, '')} onChangeText={setPhone} disabled={busy} />
          </View>
        </View>}
        {error && <ThemedText accessibilityRole="alert" style={styles.error}>{error}</ThemedText>}
        <View style={styles.actions}>
          <Button title={sentTo ? 'Verify phone number' : 'Send code'} style={authFormStyles.button} loading={busy} onPress={sentTo ? verify : send} />
          {sentTo && <>
            <Button title="Resend code" variant="ghost" disabled={busy} onPress={() => { if (Date.now() < resendAt) { setError('Wait a minute before requesting another code.'); return; } void send(); }} />
            <Button title="Change phone number" variant="ghost" disabled={busy} onPress={() => { setSentTo(null); setCode(''); setError(null); }} />
          </>}
        </View>
      </ScrollView>
      {keyboard.visible && <View style={styles.keyboardGap} />}
    </KeyboardAvoidingView>
  </SafeAreaView>;
}
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: authVisuals.canvas }, flex: { flex: 1 },
  content: { flexGrow: 1, padding: spacing.gutter, gap: 24 },
  title: { marginTop: 8 }, description: { fontSize: 16, lineHeight: 22, color: colors.secondaryLabel },
  field: { gap: 8 }, label: { fontSize: 14, lineHeight: 20, fontWeight: '600' },
  phoneRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  country: { width: 68, height: 48, borderRadius: 10, borderWidth: 3, borderColor: colors.ink, alignItems: 'center', justifyContent: 'center' },
  actions: { gap: 8 }, error: { color: colors.danger, fontSize: 14, lineHeight: 20 }, keyboardGap: { height: 16 },
});
