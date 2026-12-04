import { SetupDetailSheet } from '@/features/onboarding/setup-detail-sheet';
import { SetupChoice } from '@/features/onboarding/setup-choice';
import { authVisuals } from '@/features/auth/auth-visuals';
import { AuthInput as Input, authFormStyles } from '@/features/auth/auth-form';
import { useState } from 'react';
import { View, StyleSheet, KeyboardAvoidingView, Platform, ScrollView, Switch } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { ThemedText, Button, FlowHeader } from '@/components';
import { colors, spacing } from '@/theme';
import { useOnboardingStore } from '@/features/onboarding/onboarding-store';

export default function OnboardingMedicalHistoryScreen() {
  const router = useRouter();
  const [hasAllergies, setHasAllergies] = useState(false);
  const [allergyDetails, setAllergyDetails] = useState('');
  const [isTakingMeds, setIsTakingMeds] = useState(false);
  const [medDetails, setMedDetails] = useState('');
  const [isBleedingRisk, setIsBleedingRisk] = useState(false);
  const [gpSurgery, setGpSurgery] = useState('');
  type Detail = 'allergies' | 'medications' | 'bleeding' | 'gp';
  const [detail, setDetail] = useState<Detail | null>(null);
  const [draftEnabled, setDraftEnabled] = useState(false);
  const [draftText, setDraftText] = useState('');
  const [reviewed, setReviewed] = useState<Partial<Record<Detail, boolean>>>({});
  const details = {
    allergies: {
      title: 'Known allergies',
      description: 'e.g. Latex, Penicillin, Anaesthetics',
      label: 'Known Allergies',
    },
    medications: {
      title: 'Regular medications',
      description: 'Prescription or regular over-the-counter',
      label: 'Regular Medications',
    },
    bleeding: {
      title: 'Blood thinners / bleeding',
      description: 'e.g. Warfarin, Apixaban, Clopidogrel',
      label: 'Blood Thinners or Bleeding Disorders',
    },
    gp: {
      title: 'GP surgery',
      description: 'Add your GP surgery or practice name.',
      label: 'GP surgery / practice name',
    },
  };
  const openDetail = (next: Detail) => {
    setDraftEnabled(
      next === 'allergies' ? hasAllergies : next === 'medications' ? isTakingMeds : isBleedingRisk
    );
    setDraftText(
      next === 'allergies' ? allergyDetails : next === 'medications' ? medDetails : gpSurgery
    );
    setDetail(next);
  };
  const saveDetail = () => {
    if (detail === 'allergies') {
      setHasAllergies(draftEnabled);
      setAllergyDetails(draftText);
    }
    if (detail === 'medications') {
      setIsTakingMeds(draftEnabled);
      setMedDetails(draftText);
    }
    if (detail === 'bleeding') setIsBleedingRisk(draftEnabled);
    if (detail === 'gp') setGpSurgery(draftText);
    if (detail) setReviewed((previous) => ({ ...previous, [detail]: true }));
    setDetail(null);
  };
  const answer = (key: Detail, enabled: boolean) =>
    reviewed[key] ? (enabled ? 'Yes' : 'No') : undefined;
  const setMedicalHistory = useOnboardingStore((s) => s.setMedicalHistory);

  const handleNext = () => {
    setMedicalHistory({
      hasAllergies,
      allergyDetails: allergyDetails.trim(),
      isTakingMeds,
      medDetails: medDetails.trim(),
      isBleedingRisk,
      gpSurgery: gpSurgery.trim(),
    });
    router.push('/onboarding/consents');
  };

  return (
    <SafeAreaView style={styles.safe}>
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
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.header}>
            <ThemedText variant="largeTitle" style={[authFormStyles.formTitle, styles.title]}>
              Medical history
            </ThemedText>
            <ThemedText variant="subhead" style={styles.subtitle}>
              Essential clinical questions to keep you safe during dental treatments and
              anaesthetics.
            </ThemedText>
          </View>

          <View style={styles.form}>
            <SetupChoice
              icon="shield"
              title="Known allergies"
              description="Allergies and any relevant details."
              status={answer('allergies', hasAllergies)}
              onPress={() => openDetail('allergies')}
              label="Known Allergies"
            />
            <SetupChoice
              icon="pill"
              title="Regular medications"
              description="Prescription or over-the-counter."
              status={answer('medications', isTakingMeds)}
              onPress={() => openDetail('medications')}
              label="Regular Medications"
            />
            <SetupChoice
              icon="heart"
              title="Blood thinners / bleeding"
              description="Blood thinners or bleeding disorders."
              status={answer('bleeding', isBleedingRisk)}
              onPress={() => openDetail('bleeding')}
              label="Blood Thinners or Bleeding Disorders"
            />
            <SetupChoice
              icon="stethoscope"
              title="GP surgery"
              description={gpSurgery || 'Your GP surgery or practice name.'}
              onPress={() => openDetail('gp')}
              label="GP surgery / practice name"
            />
          </View>

          <View style={styles.actions}>
            <Button title="Continue to consents" size="lg" onPress={handleNext} />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
      <SetupDetailSheet
        visible={detail !== null}
        title={detail ? details[detail].title : ''}
        description={detail ? details[detail].description : ''}
        onClose={() => setDetail(null)}
        onSave={saveDetail}
      >
        {detail && detail !== 'gp' && (
          <View style={styles.toggleRow}>
            <ThemedText style={styles.toggleTitle}>{details[detail].title}</ThemedText>
            <Switch
              value={draftEnabled}
              onValueChange={setDraftEnabled}
              ios_backgroundColor={colors.switchOff}
              trackColor={{ true: colors.switchOn, false: colors.switchOff }}
              accessibilityRole="switch"
              accessibilityLabel={details[detail].label}
            />
          </View>
        )}
        {detail === 'allergies' && draftEnabled && (
          <Input
            label="Allergy details"
            placeholder="List your allergies"
            value={draftText}
            onChangeText={setDraftText}
          />
        )}
        {detail === 'medications' && draftEnabled && (
          <Input
            label="Medication details"
            placeholder="List medications & dosages"
            value={draftText}
            onChangeText={setDraftText}
          />
        )}
        {detail === 'gp' && (
          <Input
            label="GP surgery / practice name"
            placeholder="e.g. High Street Medical Centre"
            value={draftText}
            onChangeText={setDraftText}
          />
        )}
      </SetupDetailSheet>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  actions: {
    marginTop: 'auto',
    paddingTop: spacing.sm,
  },
  flex: {
    flex: 1,
  },
  form: {
    gap: 8,
  },
  header: {
    gap: spacing.xs,
    marginBottom: spacing.md,
    marginTop: spacing.sm,
  },
  toggleRow: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  toggleTitle: { flex: 1, fontSize: 16, lineHeight: 22, fontWeight: '600', color: colors.label },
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
  subtitle: {
    color: colors.secondaryLabel,
    fontSize: 16,
    lineHeight: 24,
  },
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
    paddingTop: 0,
    paddingBottom: 0,
  },
});
