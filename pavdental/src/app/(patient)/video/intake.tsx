import { useEffect, useRef, useState } from "react";
import { SYMPTOM_TEXT_MAX } from "@/features/video/symptom-chunks";
import {
  View,
  StyleSheet,
  ScrollView,
  Pressable,
  Switch,
} from "react-native";
import { useRouter, useLocalSearchParams } from "expo-router";
import { AppIcon, ThemedText, Input, Button, useBottomSpace } from "@/components";
import { colors, spacing, radius } from "@/theme";
import { useVideoTriageDraft, useSaveVideoTriageDraftMutation } from "@/features/video/use-video-queries";
import { DURATIONS, answersFromDraft, draftBody, hasAnswers } from "@/features/video/triage-draft";

export default function VideoIntakeScreen() {
  // The footer keeps clear of the iPhone home indicator and the Android navigation bar.
  const footerBottom = useBottomSpace(spacing.sm);
  const router = useRouter();
  const { appointmentId } = useLocalSearchParams<{ appointmentId?: string }>();
  const [symptomText, setSymptomText] = useState("");
  // Not pre-filled: a made-up 5/10 would reach the dentist as if the patient had said it.
  const [painLevel, setPainLevel] = useState<number | null>(null);
  const [hasSwelling, setHasSwelling] = useState(false);
  const [duration, setDuration] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Answers are saved as the patient goes, and come back if they left (V31).
  const [draftLoaded, setDraftLoaded] = useState(false);
  const touched = useRef(false);

  const draftQuery = useVideoTriageDraft(appointmentId);
  const saveDraftMutation = useSaveVideoTriageDraftMutation();

  useEffect(() => {
    if (!appointmentId) {
      setDraftLoaded(true);
      return;
    }
    if (draftQuery.isFetched) {
      if (!touched.current && draftQuery.data?.draft) {
        const saved = answersFromDraft(draftQuery.data.draft);
        if (saved.symptomText !== undefined) setSymptomText(saved.symptomText);
        if (saved.painLevel !== undefined) setPainLevel(saved.painLevel);
        if (saved.hasSwelling !== undefined) setHasSwelling(saved.hasSwelling);
        if (saved.duration !== undefined) setDuration(saved.duration);
      }
      setDraftLoaded(true);
    }
  }, [appointmentId, draftQuery.isFetched, draftQuery.data]);

  useEffect(() => {
    if (!draftLoaded || !appointmentId) return;
    const answers = { symptomText, painLevel, hasSwelling, duration };
    if (!hasAnswers(answers)) return;
    const timer = setTimeout(() => {
      // Best effort: a failed save must never get in the patient's way.
      saveDraftMutation.mutateAsync({ appointmentId, body: draftBody(answers) }).catch(() => {});
    }, 800);
    return () => clearTimeout(timer);
  }, [draftLoaded, appointmentId, symptomText, painLevel, hasSwelling, duration]);

  const painLevels = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  const durations = DURATIONS;

  const handleContinue = () => {
    if (!symptomText.trim()) {
      setError("Please describe the main issue or symptom you are experiencing.");
      return;
    }
    if (painLevel === null) {
      setError("Please choose how bad the pain is, from 0 to 10.");
      return;
    }
    if (duration === null) {
      setError("Please say how long you have had the problem.");
      return;
    }
    router.push({
      pathname: "/(patient)/video/photos" as any,
      params: {
        appointmentId: appointmentId || "",
        symptomText: symptomText.trim(),
        painLevel: String(painLevel),
        hasSwelling: String(hasSwelling),
        duration,
      },
    });
  };

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <ThemedText variant="largeTitle" style={styles.title}>
            What's bothering you?
          </ThemedText>
          <ThemedText style={styles.subtitle}>
            Your triage answers are sent directly to the examining dentist before they connect.
          </ThemedText>
        </View>

        {error ? (
          <View style={styles.errorBox} accessibilityRole="alert">
            <ThemedText variant="caption" style={styles.errorText}>
              {error}
            </ThemedText>
          </View>
        ) : null}

        {/* Symptoms Description */}
        <Input
          label="Describe your symptoms / dental issue"
          placeholder="e.g. Constant throbbing pain on lower right molar when drinking cold fluids"
          multiline
          numberOfLines={4}
          maxLength={SYMPTOM_TEXT_MAX}
          containerStyle={styles.textAreaContainer}
          value={symptomText}
          onChangeText={(val) => {
            touched.current = true;
            setSymptomText(val);
            if (error) setError(null);
          }}
        />

        {/* Pain Severity Scale */}
        <View style={styles.section}>
          <ThemedText variant="fieldLabel" accessibilityRole="header">
            {painLevel === null ? "Pain severity (0 to 10)" : `Pain severity: ${painLevel} / 10`}
          </ThemedText>
          <ThemedText variant="footnote" style={styles.sub}>
            0 = No pain, 10 = Severe, unmanageable pain
          </ThemedText>
          <View style={styles.painRow}>
            {painLevels.map((lvl) => {
              const selected = painLevel === lvl;
              return (
                <Pressable accessibilityRole="radio" accessibilityLabel={`Pain level ${lvl}`} accessibilityState={{ selected }}
                  key={lvl}
                  onPress={() => {
                    touched.current = true;
                    setPainLevel(lvl);
                    if (error) setError(null);
                  }}
                  style={[styles.painPill, selected && styles.painPillSelected]}
                >
                  <ThemedText
                    variant="headline"
                    style={[styles.painText, selected && styles.painTextSelected]}
                  >
                    {lvl}
                  </ThemedText>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Swelling Switch */}
        <View style={styles.switchCard}>
          <View style={styles.switchInfo}>
            <ThemedText variant="headline">Facial swelling or gum boil</ThemedText>
            <ThemedText variant="footnote" style={styles.sub}>
              Is there any visible swelling on your cheek, jaw or gums?
            </ThemedText>
          </View>
          <Switch
            value={hasSwelling}
            onValueChange={(v) => {
              touched.current = true;
              setHasSwelling(v);
            }}
            ios_backgroundColor={colors.switchOff}
            trackColor={{ true: colors.switchOn, false: colors.switchOff }}
            accessibilityRole="switch"
            accessibilityLabel="Facial Swelling or Gum Boil"
          />
        </View>

        {/* Duration */}
        <View style={styles.section}>
          <ThemedText variant="fieldLabel" accessibilityRole="header">Duration of problem</ThemedText>
          <View style={styles.durationList}>
            {durations.map((d) => {
              const active = duration === d;
              return (
                <Pressable
                  key={d}
                  accessibilityRole="button"
                  accessibilityLabel={`Duration: ${d}`}
                  accessibilityState={{ selected: active }}
                  onPress={() => {
                    touched.current = true;
                    setDuration(d);
                    if (error) setError(null);
                  }}
                  style={[styles.durationItem, active && styles.durationItemActive]}
                >
                  <ThemedText
                    variant="body"
                    style={[styles.durationText, active && styles.durationTextActive]}
                  >
                    {d}
                  </ThemedText>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* What the visit is. There is no recording, so there is nothing to agree to (decision 4). */}
        {/* One inline notice, as Wise "Email us" sets its topic line: icon, then text, no panel. */}
        <View style={styles.notice}>
          <AppIcon name="video" size={24} color={colors.label} />
          <View style={styles.noticeText}>
            <ThemedText variant="headline">Your video visit is not recorded</ThemedText>
            <ThemedText variant="footnote" style={styles.sub}>
              It is a live call between you and your dentist. Your dentist will see the answers and photos you send here.
            </ThemedText>
          </View>
        </View>
      </ScrollView>

      {/* Footer */}
      <View style={[styles.footer, { paddingBottom: footerBottom }]}>
        <Button
          title="Add photos of your teeth"
          size="lg"
          onPress={handleContinue}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  notice: {
    alignItems: "flex-start",
    flexDirection: "row",
    gap: spacing.md,
  },
  noticeText: {
    flex: 1,
    gap: 2,
  },
  container: {
    backgroundColor: colors.background,
    flex: 1,
  },
  content: {
    gap: spacing.lg,
    paddingHorizontal: spacing.gutter,
    paddingVertical: spacing.md,
    paddingBottom: spacing.xxl,
  },
  // Wise selectable options: outlined 40pt pills, white fill; selected is ink with white text.
  durationItem: {
    alignItems: "center",
    backgroundColor: colors.background,
    borderColor: colors.inputUnderline,
    borderRadius: radius.full,
    borderWidth: 1,
    height: 40,
    justifyContent: "center",
    paddingHorizontal: spacing.md,
  },
  durationItemActive: {
    backgroundColor: colors.ink,
    borderColor: colors.ink,
  },
  durationList: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.xs,
    marginTop: spacing.xs,
  },
  durationText: {
    color: colors.label,
    fontSize: 14,
    fontWeight: "600",
    lineHeight: 20,
  },
  durationTextActive: {
    color: colors.onInk,
  },
  errorBox: {
    backgroundColor: colors.dangerSubtle,
    borderRadius: radius.sm,
    padding: spacing.sm,
  },
  errorText: {
    color: colors.danger,
  },
  footer: {
    backgroundColor: colors.background,
    paddingHorizontal: spacing.gutter,
    paddingVertical: spacing.sm,
  },
  header: {
    gap: spacing.xxs,
  },
  // A 0-10 scale as 48pt rounded tiles, six to a row (Visible's symptom grid),
  // outlined like a Wise field; the chosen score fills with ink.
  painPill: {
    alignItems: "center",
    backgroundColor: colors.background,
    borderColor: colors.inputUnderline,
    borderCurve: "continuous",
    borderRadius: radius.sm,
    borderWidth: 1,
    height: 48,
    justifyContent: "center",
    width: 48,
  },
  painPillSelected: {
    backgroundColor: colors.ink,
    borderColor: colors.ink,
  },
  painRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.xs,
    marginTop: spacing.xs,
  },
  painText: {
    color: colors.label,
  },
  painTextSelected: {
    color: colors.onInk,
  },
  section: {
    gap: spacing.xs,
  },
  sub: {
    color: colors.secondaryLabel,
  },
  subtitle: {
    color: colors.secondaryLabel,
    fontSize: 16,
    lineHeight: 24,
  },
  switchCard: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    backgroundColor: "transparent",
    borderRadius: 0,
    padding: 0,
  },
  switchInfo: {
    flex: 1,
    gap: 2,
    paddingRight: spacing.sm,
  },
  textAreaContainer: {
    minHeight: 100,
  },
  // Wise large title 32/38.
  title: {
    color: colors.label,
    fontSize: 32,
    letterSpacing: -0.8,
    lineHeight: 38,
  },
});

