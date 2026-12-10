import { useState } from 'react';
import { symptomChunks, SYMPTOM_TEXT_MAX } from '@/features/video/symptom-chunks';
import { View, StyleSheet, ScrollView, Pressable } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { pickTriagePhoto, uploadFileName } from '@/features/video/pick-photo';
import { ThemedText, Button, AppIcon, Toast, bottomSpace } from '@/components';
import { colors, radius, spacing } from '@/theme';
import { useUploadTriagePhotoMutation, useSubmitVideoTriageMutation } from '@/features/video/use-video-queries';

interface ReviewSlot {
  id: string;
  label: string;
  captured: boolean;
  uri?: string;
  mimeType?: string;
}

export default function PhotoReviewScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{
    appointmentId?: string;
    symptomText?: string;
    painLevel?: string;
    hasSwelling?: string;
    duration?: string;
    photos?: string;
  }>();
  const appointmentId = params.appointmentId;
  // Photos picked on the previous screen, keyed by slot id.
  const picked: Record<string, { uri: string; mimeType?: string }> = (() => {
    try {
      const raw = JSON.parse(params.photos || '{}') as Record<string, unknown>;
      return Object.fromEntries(
        Object.entries(raw).flatMap(([id, v]) =>
          typeof v === 'string'
            ? [[id, { uri: v }]]
            : v && typeof v === 'object' && 'uri' in v && typeof (v as { uri: unknown }).uri === 'string'
              ? [[id, v as { uri: string; mimeType?: string }]]
              : []
        )
      );
    } catch {
      return {};
    }
  })();
  const slotFrom = (id: string, label: string): ReviewSlot => ({
    id,
    label,
    captured: !!picked[id],
    uri: picked[id]?.uri,
    mimeType: picked[id]?.mimeType,
  });
  const [slots, setSlots] = useState<ReviewSlot[]>([
    slotFrom('front', 'Front teeth (bite closed)'),
    slotFrom('affected', 'Affected / painful area'),
    slotFrom('upper', 'Upper arch'),
    slotFrom('lower', 'Lower arch'),
  ]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [toast, setToast] = useState<{ message: string; tone: 'success' | 'error' } | null>(null);

  const retake = async (id: string) => {
    const photo = await pickTriagePhoto();
    if (!photo) return;
    setSlots((prev) =>
      prev.map((s) => (s.id === id ? { ...s, captured: true, uri: photo.uri, mimeType: photo.mimeType } : s))
    );
    setToast({ message: 'Photo updated', tone: 'success' });
  };

  const uploadPhotoMutation = useUploadTriagePhotoMutation();
  const submitTriageMutation = useSubmitVideoTriageMutation();

  const submit = async (withPhotos: boolean) => {
    if (!appointmentId) {
      setToast({
        message: "We couldn't find this consultation. Go back and open it from your appointments.",
        tone: 'error',
      });
      return;
    }
    setIsSubmitting(true);
    try {
      // Upload the photos the patient added
      const uploadedPhotoUrls: string[] = [];
      let failedUploads = 0;
      let lastUploadError: string | null = null;
      for (const slot of withPhotos ? slots : []) {
        if (slot.captured && slot.uri) {
          try {
            const mimeType = slot.mimeType || 'image/jpeg';
            const url = await uploadPhotoMutation.mutateAsync({
              appointmentId,
              slotLabel: slot.label,
              uri: slot.uri,
              fileName: uploadFileName(slot.id, mimeType),
              mimeType,
            });
            uploadedPhotoUrls.push(url);
          } catch (err: unknown) {
            failedUploads += 1;
            lastUploadError = err instanceof Error ? err.message : "Check your connection and try again.";
          }
        }
      }
      if (failedUploads > 0) {
        const what = failedUploads === 1 ? "One photo didn't upload." : `${failedUploads} photos didn't upload.`;
        throw new Error(`${what} ${lastUploadError ?? 'Try again, or send without photos.'}`);
      }

      const chiefComplaint = params.symptomText?.trim().slice(0, SYMPTOM_TEXT_MAX) || 'Intake triage review';
      // Never invent a pain score: without one, go back and ask.
      if (!params.painLevel || !Number.isInteger(Number(params.painLevel))) {
        throw new Error('Please go back and choose how bad the pain is.');
      }
      const painLevelNum = Math.max(0, Math.min(10, Number(params.painLevel)));
      const symptomsList: string[] = [];
      // Long descriptions go as several entries, each within the server's limit.
      if (params.symptomText?.trim()) symptomsList.push(...symptomChunks(params.symptomText));
      if (params.hasSwelling === 'true') symptomsList.push('Swelling');

      const triagePayload: Record<string, unknown> = {
        appointmentId,
        chiefComplaint,
        painLevel: painLevelNum,
      };
      if (params.duration?.trim()) triagePayload.duration = params.duration.trim();
      if (symptomsList.length > 0) triagePayload.symptoms = symptomsList;
      if (uploadedPhotoUrls.length > 0) triagePayload.photos = uploadedPhotoUrls;

      await submitTriageMutation.mutateAsync(triagePayload);

      setToast({ message: 'Sent to your dentist', tone: 'success' });
      router.push({
        pathname: '/(patient)/video/device-check' as never,
        params: { appointmentId: appointmentId || '' },
      });
    } catch (err: unknown) {
      setToast({ message: err instanceof Error ? err.message : 'Failed to submit triage', tone: 'error' });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <View style={styles.container}>
      {toast ? (
        <Toast message={toast.message} tone={toast.tone} onDismiss={() => setToast(null)} />
      ) : null}

      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <ThemedText variant="largeTitle" style={styles.title}>
            Check your photos
          </ThemedText>
          <ThemedText variant="subhead" style={styles.subtitle}>
            Add or replace any photo that's missing, blurry or cropped. Photos are optional.
          </ThemedText>
        </View>

        <View style={styles.list}>
          {slots.map((slot) => (
            <View key={slot.id} style={styles.rowCard}>
              <View style={[styles.thumb, !slot.captured && styles.thumbEmpty]}>
                {slot.uri ? (
                  <Image
                    source={{ uri: slot.uri }}
                    style={styles.thumbImage}
                    contentFit="cover"
                    accessibilityLabel={`Your photo of ${slot.label}`}
                  />
                ) : (
                  <AppIcon name="camera" size={24} color={colors.ink} />
                )}
              </View>
              <View style={styles.rowInfo}>
                <ThemedText variant="headline" style={styles.rowTitle}>
                  {slot.label}
                </ThemedText>
                <ThemedText
                  variant="footnote"
                  style={slot.captured ? styles.rowStatusOk : styles.rowStatusPending}
                >
                  {slot.captured ? 'Added' : 'Not added'}
                </ThemedText>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${slot.captured ? 'Replace' : 'Add'} photo of ${slot.label}`}
                onPress={() => retake(slot.id)}
                style={({ pressed }) => [styles.retakeBtn, pressed && { opacity: 0.7 }]}
              >
                <ThemedText variant="subhead" style={styles.retakeText}>
                  {slot.captured ? 'Replace' : 'Add'}
                </ThemedText>
              </Pressable>
            </View>
          ))}
        </View>

        <View style={styles.noteRow}>
          <AppIcon name="shield" size={20} color={colors.secondaryLabel} />
          <ThemedText variant="footnote" style={styles.noteText}>
            Photos are encrypted and only visible to your treating clinician.
          </ThemedText>
        </View>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: bottomSpace(insets.bottom, spacing.md) }]}>
        <Button
          title={slots.some((s) => s.captured) ? 'Send to your dentist' : 'Send without photos'}
          size="lg"
          loading={isSubmitting}
          disabled={isSubmitting}
          onPress={() => submit(true)}
        />
        {slots.some((s) => s.captured) ? (
          <Button
            title="Send without photos"
            variant="ghost"
            size="sm"
            disabled={isSubmitting}
            onPress={() => submit(false)}
          />
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.background,
    flex: 1,
  },
  content: {
    gap: spacing.md,
    paddingHorizontal: spacing.gutter,
    paddingVertical: spacing.md,
    paddingBottom: spacing.xxl,
  },
  footer: {
    backgroundColor: colors.background,
    gap: spacing.xs,
    paddingHorizontal: spacing.gutter,
    paddingVertical: spacing.sm,
  },
  header: {
    gap: spacing.xxs,
  },
  list: {
    gap: spacing.sm,
  },
  noteRow: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  noteText: {
    color: colors.secondaryLabel,
    flex: 1,
  },
  // Wise's small trailing pill ("Change"): light green, 36pt, 44pt touch area.
  retakeBtn: {
    alignItems: 'center',
    backgroundColor: colors.accentSubtle,
    borderRadius: radius.full,
    justifyContent: 'center',
    minHeight: 36,
    minWidth: 44,
    paddingHorizontal: spacing.md,
  },
  retakeText: {
    color: colors.onAccent,
    fontWeight: '600',
  },
  rowCard: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.md,
    minHeight: 72,
    paddingVertical: spacing.sm,
  },
  rowInfo: {
    flex: 1,
    gap: 2,
  },
  rowStatusOk: {
    color: colors.success,
  },
  rowStatusPending: {
    color: colors.secondaryLabel,
  },
  rowTitle: {
    color: colors.label,
  },
  subtitle: {
    color: colors.secondaryLabel,
  },
  thumb: {
    alignItems: 'center',
    borderColor: colors.separator,
    borderRadius: 24,
    borderWidth: 1,
    height: 48,
    justifyContent: 'center',
    overflow: 'hidden',
    width: 48,
  },
  thumbImage: {
    height: 48,
    width: 48,
  },
  thumbEmpty: {
    backgroundColor: colors.background,
  },
  // Wise large title 32/38.
  title: {
    color: colors.label,
    fontSize: 32,
    letterSpacing: -0.8,
    lineHeight: 38,
  },
});
