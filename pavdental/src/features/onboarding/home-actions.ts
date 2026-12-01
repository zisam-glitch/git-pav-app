import type { HomeActionProgress } from './home-action-progress';
import type { AuthUser } from '@/features/auth/auth-store';
import type { AppIconName } from '@/components/app-icon';

export type HomeSetupAction = {
  id: 'email' | 'phone' | 'setup' | 'protection' | 'child' | 'emergency' | 'notifications' | 'payment';
  title: string;
  icon: AppIconName;
  destination: string;
};
type Consent = { consentType: string; isGranted?: boolean };
export type HomeSetupState = {
  user: AuthUser | null;
  profile: unknown;
  consents: Consent[] | undefined;
  protectionEnabled: boolean;
  hasChildren: boolean | undefined;
  hasPaymentMethod?: boolean;
  notificationsConfigured?: boolean;
  progress?: HomeActionProgress;
};

/** Derived from saved account state, never from pressing or dismissing a card. */
export function homeSetupActions({ user, profile, consents, protectionEnabled, hasChildren, hasPaymentMethod, notificationsConfigured, progress }: HomeSetupState) {
  const actions: HomeSetupAction[] = [];
  const optional: HomeSetupAction[] = [];
  if (!user) return { actions, optional, ready: false };
  if (!user.emailVerified) actions.push({ id: 'email', title: 'Verify your email address', icon: 'mail', destination: '/(auth)/verify-email' });
  if (!user.phoneVerified) actions.push({ id: 'phone', title: 'Verify your phone number', icon: 'phone', destination: '/onboarding/verify-phone' });

  // Do not interpret a pending/failed query as an empty patient profile.
  if (profile && typeof profile === 'object' && consents !== undefined) {
    const p = profile as { dob?: unknown; address?: { line1?: unknown; postcode?: unknown }; addressLine1?: unknown; postcode?: unknown; medicalHistory?: unknown; emergencyContact?: { name?: string; phone?: string }; emergencyContactName?: string; emergencyContactPhone?: string };
    const history = p.medicalHistory;
    const hasHistory = history && typeof history === 'object' && Object.keys(history).length > 0;
    const hasAddress = (p.address?.line1 || p.addressLine1) && (p.address?.postcode || p.postcode);
    const hasConsents = ['data_processing', 'clinical_records'].every(type =>
      consents.some(c => c.consentType === type && c.isGranted !== false));
    const contactName = p.emergencyContact?.name ?? p.emergencyContactName;
    const contactPhone = p.emergencyContact?.phone ?? p.emergencyContactPhone;
    if (!contactName?.trim() || !contactPhone?.trim()) optional.push({ id: 'emergency', title: 'Add an emergency contact', icon: 'heart', destination: '/(patient)/(tabs)/profile/emergency-contact' });
    if (!p.dob || !hasAddress || !hasHistory || !hasConsents) {
      // One resumable action owns the ordered passcode → profile flow.
      actions.push({ id: 'setup', title: protectionEnabled ? 'Complete your profile' : 'Finish setting up your account', icon: 'profile', destination: protectionEnabled ? '/onboarding/profile' : '/(auth)/account-created?step=passcode' });
    }
  }
  if (notificationsConfigured === false) optional.push({ id: 'notifications', title: 'Choose notification preferences', icon: 'bell', destination: '/(patient)/(tabs)/profile/notifications' });
  if (!protectionEnabled && !actions.some(action => action.id === 'setup')) optional.push({ id: 'protection', title: 'Set up passcode protection', icon: 'lock', destination: '/(auth)/account-created?step=passcode' });
  if (hasChildren === false) optional.push({ id: 'child', title: 'Dependants & family', icon: 'users', destination: '/(patient)/(tabs)/profile/dependants' });
  if (hasPaymentMethod === false) optional.push({ id: 'payment', title: 'Add a payment method', icon: 'creditCard', destination: '/(patient)/(tabs)/profile/payment-methods' });
  const pending = optional.filter(action => !progress?.opened[action.id as keyof HomeActionProgress['opened']]);
  return { actions, optional: pending, ready: Boolean(profile && typeof profile === 'object' && consents !== undefined) };
}
