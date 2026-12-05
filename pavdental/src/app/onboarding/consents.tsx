import { SetupDetailSheet } from '@/features/onboarding/setup-detail-sheet';
import { SetupChoice } from '@/features/onboarding/setup-choice';
import { authFormStyles } from '@/features/auth/auth-form';
import { authVisuals } from '@/features/auth/auth-visuals';
import { useState } from 'react';
import { View, StyleSheet, ScrollView, Switch } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { ThemedText, Button, FlowHeader } from '@/components';
import { colors, spacing } from '@/theme';
import { useCompleteOnboardingMutation } from '@/features/account/account-hooks';
import { onboardingSaveError } from '@/features/onboarding/validation';
import { useAuthStore } from '@/features/auth/auth-store';
import {
  useOnboardingStore,
  OnboardingMedicalHistory,
} from '@/features/onboarding/onboarding-store';

/** Free-text gender → backend enum; unmappable values → "other" */
function mapGender(value: string): string | undefined {
  const v = value.trim().toLowerCase();
  if (!v) return undefined;
  if (['male', 'm'].includes(v)) return 'male';
  if (['female', 'f'].includes(v)) return 'female';
  if (v.includes('prefer') || v.includes('not say')) return 'prefer_not_to_say';
  return 'other';
}

export default function OnboardingConsentsScreen() {
  const router = useRouter();
  const [dataProcessing, setDataProcessing] = useState(false);
  const [treatmentConsent, setTreatmentConsent] = useState(false);
  const [directMarketing, setDirectMarketing] = useState(false);
  type ConsentDetail = 'data' | 'treatment' | 'recall';
  const [detail, setDetail] = useState<ConsentDetail | null>(null);
  const [draftChoice, setDraftChoice] = useState(false);
  const details = {
    data: {
      title: 'Health data processing',
      label: 'Special Category Health Data Consent',
      description:
        'I consent to Pav Dental storing and processing my sensitive medical and dental history to provide clinical triage, examinations, and healthcare.',
    },
    treatment: {
      title: 'General treatment',
      label: 'General Treatment and Examination Consent',
      description:
        'I understand that examinations, X-rays, video consultations, and emergency triage may be conducted by registered GDC practitioners.',
    },
    recall: {
      title: 'Recall & reminders',
      label: 'Hygiene and Recall Reminders Consent',
      description:
        'Receive email reminders when your routine 6-month checkup or hygiene session is due.',
    },
  };
  const openDetail = (next: ConsentDetail) => {
    setDraftChoice(
      next === 'data' ? dataProcessing : next === 'treatment' ? treatmentConsent : directMarketing
    );
    setDetail(next);
  };
  const saveChoice = () => {
    if (detail === 'data') setDataProcessing(draftChoice);
    if (detail === 'treatment') setTreatmentConsent(draftChoice);
    if (detail === 'recall') setDirectMarketing(draftChoice);
    setError(null);
    setDetail(null);
  };
  const [error, setError] = useState<string | null>(null);
  const completeMutation = useCompleteOnboardingMutation();
  const isSubmitting = completeMutation.isPending;
  const setConsents = useOnboardingStore((s) => s.setConsents);
  const draft = useOnboardingStore();
  const { user } = useAuthStore();

  const handleComplete = async () => {
    if (!dataProcessing || !treatmentConsent) {
      setError('Choose both required consents to continue.');
      return;
    }
    if (!user?.profileId) {
      setError('Session error — please sign in again.');
      return;
    }

    setError(null);
    try {
      setConsents({ dataProcessing, treatmentConsent, directMarketing });

      const history: OnboardingMedicalHistory = draft.medicalHistory;

      const grants: Array<{ consentType: string; lawfulBasis: string }> = [
        { consentType: 'data_processing', lawfulBasis: 'consent' },
        { consentType: 'clinical_records', lawfulBasis: 'consent' },
        ...(directMarketing ? [{ consentType: 'marketing', lawfulBasis: 'consent' }] : []),
      ];

      await completeMutation.mutateAsync({
        profileId: user.profileId,
        profile: {
          dob: draft.dob || undefined,
          gender: mapGender(draft.gender),
          addressLine1: draft.addressLine1 || undefined,
          addressLine2: draft.addressLine2 || undefined,
          city: draft.city || undefined,
          postcode: draft.postcode || undefined,
          emergencyContactName: draft.emergencyContactName || undefined,
          emergencyContactPhone: draft.emergencyContactPhone || undefined,
          medicalHistory: {
            hasAllergies: history.hasAllergies,
            allergies: history.allergyDetails || undefined,
            isTakingMeds: history.isTakingMeds,
            medications: history.medDetails || undefined,
            isBleedingRisk: history.isBleedingRisk,
            gpSurgery: history.gpSurgery || undefined,
          },
        },
        grants,
      });

      router.push('/onboarding/complete');
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? onboardingSaveError(err.message)
          : 'Could not finish setup. Please try again.';
      setError(msg);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.topNav}>
        <FlowHeader controlStyle={authFormStyles.control} iconSize={24} insetHandled />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <ThemedText variant="largeTitle" style={[authFormStyles.formTitle, styles.title]}>
            Privacy & consents
          </ThemedText>
          <ThemedText variant="subhead" style={styles.subtitle}>
            We handle your data under UK GDPR. Our privacy notice explains how.
          </ThemedText>
        </View>

        <View style={styles.consentList}>
          <SetupChoice
            icon="shield"
            title="Health data processing"
            requirement="Required"
            status={dataProcessing ? 'Selected' : 'Not selected'}
            onPress={() => openDetail('data')}
            label="Special Category Health Data Consent"
          />
          <SetupChoice
            icon="stethoscope"
            title="General treatment"
            requirement="Required"
            status={treatmentConsent ? 'Selected' : 'Not selected'}
            onPress={() => openDetail('treatment')}
            label="General Treatment and Examination Consent"
          />
          <SetupChoice
            icon="bell"
            title="Recall & reminders"
            requirement="Optional"
            status={directMarketing ? 'Selected' : 'Not selected'}
            onPress={() => openDetail('recall')}
            label="Hygiene and Recall Reminders Consent"
          />
        </View>
        {error ? (
          <ThemedText style={styles.errorText} accessibilityRole="alert">
            {error}
          </ThemedText>
        ) : null}
      </ScrollView>
      <View style={styles.actions}>
        <Button
          title={isSubmitting ? 'Saving your details...' : 'Complete registration'}
          size="lg"
          style={authFormStyles.button}
          loading={isSubmitting}
          onPress={handleComplete}
        />
      </View>
      <SetupDetailSheet
        visible={detail !== null}
        title={detail ? details[detail].title : ''}
        description={detail ? details[detail].description : ''}
        onClose={() => setDetail(null)}
        onSave={saveChoice}
      >
        {detail && (
          <View style={styles.toggleRow}>
            <ThemedText style={styles.toggleTitle}>{details[detail].title}</ThemedText>
            <Switch
              value={draftChoice}
              onValueChange={setDraftChoice}
              ios_backgroundColor={colors.switchOff}
              trackColor={{ true: colors.switchOn, false: colors.switchOff }}
              accessibilityRole="switch"
              accessibilityLabel={details[detail].label}
            />
          </View>
        )}
      </SetupDetailSheet>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  toggleRow: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  toggleTitle: { flex: 1, fontSize: 16, lineHeight: 22, fontWeight: '600', color: colors.label },
  actions: { paddingHorizontal: spacing.gutter, paddingTop: 12, paddingBottom: 16 },
  consentList: { gap: 8 },
  errorText: { color: colors.danger, fontSize: 14, lineHeight: 20, marginTop: 16 },
  header: { gap: spacing.xs, marginBottom: spacing.md, marginTop: spacing.sm },
  safe: { backgroundColor: authVisuals.canvas, flex: 1 },
  scrollContent: {
    flexGrow: 1,
    paddingBottom: 24,
    paddingHorizontal: spacing.gutter,
    paddingTop: 8,
  },
  subtitle: { color: colors.secondaryLabel, fontSize: 16, lineHeight: 24 },
  title: {
    color: colors.label,
    fontSize: 30,
    lineHeight: 34,
    fontWeight: '600',
    letterSpacing: -0.7,
  },
  topNav: {
    zIndex: 1,
    flexShrink: 0,
    backgroundColor: authVisuals.canvas,
    paddingHorizontal: spacing.gutter,
  },
});
