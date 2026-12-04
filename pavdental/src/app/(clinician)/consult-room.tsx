import { useState, useEffect } from "react";
import { View, StyleSheet, Pressable, ScrollView, Alert } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter, useLocalSearchParams } from "expo-router";
import { ThemedText, AppIcon, Avatar, Badge, Button, IconButton, IconTile, Input, SegmentedControl, type AppIconName } from "@/components";
import { colors, spacing, radius, sizes } from "@/theme";
import { useMyAppointments } from "@/features/hooks/use-dental-api";
import { triageSummary } from "@/features/video/triage-summary";
import { FOLLOW_UP_OPTIONS, canSaveConsult, consultPayload, type FollowUp } from "@/features/video/consult-form";
import {
  useAdmitVideoPatientMutation,
  useClinicianVideoRoomMutation,
  useEndVideoConsultMutation,
  useSendAppointmentMessageMutation,
  useTriagePhotos,
  useVideoPresence,
} from "@/features/video/use-video-queries";
import { queryKeys } from "@/lib/query-keys";
import { useScreenIsActive } from "@/lib/app-focus";
import { useQuery } from "@tanstack/react-query";
import { fetchOdontogram } from "@/features/records/records-api";
import { toothFinding } from "@/features/records/tooth-finding";
import { Image } from "expo-image";
import { toothLabel, fdiText, UPPER_CHART_ROW, LOWER_CHART_ROW } from "@/features/records/tooth-number";
import { NativeVideoCall } from "@/features/video/native-call";
import { patientPresenceLine } from "@/features/video/waiting-state";

export default function ClinicianConsultRoomScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    patientName?: string;
    appointmentId?: string;
    chiefComplaint?: string;
  }>();

  // No stand-in patient: the room only exists for a real appointment.
  const patientName = params.patientName || "Patient";
  const appointmentId = params.appointmentId;
  // The schedule has already loaded today's appointments with their triage
  // answers; read this one from there rather than from a single text param.
  const { data: todays } = useMyAppointments({ scope: "today" });
  const appointment = todays?.find((a) => a.id === appointmentId);
  const triage = triageSummary(appointment?.triageData, appointment?.intraoralPhotos);
  const chiefComplaint = triage.complaint || params.chiefComplaint?.trim() || null;
  // Links to the photos expire, so ask for fresh ones when the room opens.
  const { data: triagePhotos, isError: photosFailed } = useTriagePhotos(appointmentId);

  // The patient's chart, read for the tooth detail. A failed read is said, never shown as "no findings".
  const patientId: string | undefined = appointment?.patientId || appointment?.patient?.id;
  const chart = useQuery({
    queryKey: queryKeys.odontogram(patientId),
    enabled: !!patientId,
    staleTime: 60 * 1000,
    queryFn: () => fetchOdontogram(patientId as string),
  });
  const roomMutation = useClinicianVideoRoomMutation();
  const admitMutation = useAdmitVideoPatientMutation();
  const sendMessageMutation = useSendAppointmentMessageMutation();
  const endConsultMutation = useEndVideoConsultMutation();
  const [roomAttempt, setRoomAttempt] = useState(0);

  const [activeTab, setActiveTab] = useState<"video" | "triage" | "chart">("video");
  const [selectedTooth, setSelectedTooth] = useState<number>(1);
  // The private Daily room for this appointment and the clinician's owner
  // token. The call runs natively in the Video call tab and keeps going while
  // the clinician reads the triage or the chart; the token is what lets them in.
  const [room, setRoom] = useState<{ url: string; token: string } | null>(null);
  const [inCall, setInCall] = useState(false);
  // The timer counts from when the clinician joined, measured against the
  // clock, so it stays right after the screen was in the background.
  const [callStartedAt, setCallStartedAt] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [roomError, setRoomError] = useState<string | null>(null);
  const [admitted, setAdmitted] = useState(false);
  const admitting = admitMutation.isPending;
  const [showSummaryModal, setShowSummaryModal] = useState(false);
  // A message to the patient, in this visit's conversation (V49).
  const [showMessage, setShowMessage] = useState(false);
  const [messageText, setMessageText] = useState("");
  const sendingMessage = sendMessageMutation.isPending;
  const [messageNote, setMessageNote] = useState<{ text: string; failed: boolean } | null>(null);
  const [concludeNotes, setConcludeNotes] = useState("");
  const [concludeDiagnosis, setConcludeDiagnosis] = useState("");
  const [concludePlan, setConcludePlan] = useState("");
  const [concludeFollowUp, setConcludeFollowUp] = useState<FollowUp>("none");
  const isEnding = endConsultMutation.isPending;

  const handleEndConsultation = async () => {
    if (!appointmentId) return;
    try {
      await endConsultMutation.mutateAsync(
        consultPayload(appointmentId, {
          diagnosis: concludeDiagnosis,
          notes: concludeNotes,
          plan: concludePlan,
          followUp: concludeFollowUp,
        }) as unknown as Record<string, unknown>,
      );
      router.replace("/(clinician)/schedule");
    } catch (err: unknown) {
      setRoomError(err instanceof Error ? err.message : "Failed to end consultation");
    }
  };

  useEffect(() => {
    async function initRoom() {
      if (!appointmentId) return;
      setRoomError(null);
      try {
        const nextRoom = await roomMutation.mutateAsync(appointmentId);
        setRoom(nextRoom);
      } catch (err: unknown) {
        setRoomError(
          err instanceof Error ? err.message : "Could not open the video room. Check your connection and try again."
        );
      }
    }
    initRoom();
  }, [appointmentId, roomAttempt]);

  const sendMessage = async () => {
    const body = messageText.trim();
    if (!body || !appointmentId || sendingMessage) return;
    setMessageNote(null);
    try {
      await sendMessageMutation.mutateAsync({ appointmentId, body });
      setMessageText("");
      setMessageNote({ text: "Message sent to the patient.", failed: false });
    } catch (err: unknown) {
      setMessageNote({
        text: err instanceof Error ? err.message : "Your message did not send. Please try again.",
        failed: true,
      });
    }
  };

  // The server knows whether the patient is waiting and whether they were let in,
  // so this reads it, rather than remembering admission on the phone only (V10).
  const { data: presence } = useVideoPresence(appointmentId);
  useEffect(() => {
    if (presence?.admitted) setAdmitted(true);
  }, [presence?.admitted]);

  const admitPatient = async () => {
    if (!appointmentId) return;
    try {
      await admitMutation.mutateAsync(appointmentId);
      setAdmitted(true);
    } catch (err: unknown) {
      setRoomError(err instanceof Error ? err.message : "Could not let the patient in. Please try again.");
    }
  };

  // Live call timer
  const isScreenActive = useScreenIsActive();
  useEffect(() => {
    if (!callStartedAt) return;
    setNow(Date.now());
    if (!isScreenActive) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [callStartedAt, isScreenActive]);
  const seconds = callStartedAt ? Math.max(0, Math.floor((now - callStartedAt) / 1000)) : 0;

  const joinCall = () => {
    if (!room) return;
    setCallStartedAt((prev) => prev ?? Date.now());
    setInCall(true);
    setActiveTab("video");
  };

  const formatTime = (totalSec: number) => {
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    return `${mins < 10 ? "0" : ""}${mins}:${secs < 10 ? "0" : ""}${secs}`;
  };

  // Leaving while the call is on would drop the patient mid-consultation.
  const exitRoom = () => {
    if (!inCall) {
      router.replace("/(clinician)/schedule");
      return;
    }
    Alert.alert("Leave the consultation?", "The video call will end for you. The patient may still be in the room.", [
      { text: "Stay", style: "cancel" },
      { text: "Leave", style: "destructive", onPress: () => router.replace("/(clinician)/schedule") },
    ]);
  };

  const handleEndAndPrescribe = () => {
    router.push({
      pathname: "/(clinician)/rx-dispense",
      params: {
        patientName,
        appointmentId,
      },
    } as never);
  };

  if (!appointmentId) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.page}>
          <View style={styles.topBar}>
            <IconButton icon="close" label="Close" variant="soft" onPress={() => router.replace("/(clinician)/schedule")} />
          </View>
          <View style={styles.pageBody}>
            <ThemedText variant="largeTitle" accessibilityRole="header" style={styles.title}>
              Consultation room
            </ThemedText>
            <ThemedText variant="body" style={styles.lede}>
              Open the consultation room from an appointment on your schedule.
            </ThemedText>
          </View>
          <View style={styles.pageFooter}>
            <Button title="Back to schedule" size="lg" onPress={() => router.replace("/(clinician)/schedule")} />
          </View>
        </View>
      </SafeAreaView>
    );
  }

  const renderTooth = (num: number) => {
    const isSelected = selectedTooth === num;
    return (
      <Pressable accessibilityRole="button" accessibilityLabel={toothLabel(num)} accessibilityState={{ selected: isSelected }}
        key={num}
        onPress={() => setSelectedTooth(num)}
        style={[
          styles.toothCapsule,
          isSelected && styles.toothCapsuleSelected,
        ]}
      >
        <ThemedText
          variant="caption"
          style={[
            styles.toothNumText,
            isSelected && styles.toothNumTextSelected,
          ]}
        >
          {fdiText(num)}
        </ThemedText>
      </Pressable>
    );
  };

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.container}>
        {/* Top bar: round close on the left (Wise), the patient and the call timer */}
        <View style={styles.topBar}>
          <IconButton icon="close" label="Exit consultation room" variant="soft" onPress={exitRoom} />
          {/* Before joining, the video tab shows the name as its large title; don't repeat it here. */}
          <ThemedText variant="headline" style={styles.patientName} numberOfLines={1}>
            {activeTab === "video" && !inCall ? "" : patientName}
          </ThemedText>
          <Badge label={`${formatTime(seconds)}`} variant="success" />
        </View>

        <View style={styles.segmentWrap}>
          <SegmentedControl
            segments={[
              { key: "video", label: "Video call" },
              { key: "triage", label: "Triage & photos" },
              { key: "chart", label: "Tooth chart" },
            ]}
            value={activeTab}
            onChange={setActiveTab}
          />
        </View>

        {/* The call stays mounted (and audible) on the other tabs. */}
        {inCall && room && (
          <View style={[styles.videoArea, activeTab !== "video" && styles.hidden]}>
            <NativeVideoCall
              url={room.url}
              token={room.token}
              otherLabel="the patient"
              onLeft={() => setInCall(false)}
              style={styles.callStage}
            />
            {!admitted && (
              <View style={styles.callActions}>
                <Button title="Let patient in" variant="secondary" size="lg" loading={admitting} onPress={admitPatient} />
              </View>
            )}
            {roomError && (
              <ThemedText variant="footnote" style={styles.roomError} accessibilityRole="alert">
                {roomError}
              </ThemedText>
            )}
          </View>
        )}

        {/* Dynamic Center Area */}
        {activeTab === "video" ? (
          inCall ? null : (
          /* Before joining (and while the room opens, or if it failed to): Wise page layout */
          <ScrollView style={styles.flex} contentContainerStyle={styles.preJoin}>
            <View style={styles.headerBlock}>
              <ThemedText variant="largeTitle" accessibilityRole="header" style={styles.title}>
                {patientName}
              </ThemedText>
              <ThemedText variant="body" style={styles.lede}>
                {patientPresenceLine({ admitted, waiting: !!presence?.patientWaiting })}
              </ThemedText>
              {roomError && (
                <ThemedText variant="footnote" style={styles.roomError} accessibilityRole="alert">
                  {roomError}
                </ThemedText>
              )}
            </View>

            {/* Call-app waiting stage: a tall tile with the patient's initials in the middle
                and the camera state in the corner, where the picture appears once joined. */}
            <View style={styles.streamBox}>
              <Avatar name={patientName} size="lg" />
              <ThemedText variant="footnote" style={styles.streamCaption} numberOfLines={1}>
                {patientName}
              </ThemedText>
              <View style={styles.streamCorner}>
                <AppIcon name="video" size={18} color={colors.label} />
              </View>
            </View>

            <View style={styles.callActions}>
              <Button
                title={callStartedAt ? "Rejoin video call" : "Join video call"}
                size="lg"
                disabled={!room}
                loading={!room && !roomError}
                onPress={joinCall}
              />
              {!room && roomError ? (
                <Button title="Try opening the room again" variant="secondary" size="lg" onPress={() => setRoomAttempt((n) => n + 1)} />
              ) : null}
              <Button
                title={admitted ? "Patient let in" : "Let patient in"}
                variant="secondary"
                size="lg"
                disabled={admitted}
                loading={admitting}
                onPress={admitPatient}
              />
            </View>
          </ScrollView>
          )
        ) : activeTab === "triage" ? (
          <ScrollView style={styles.flex} contentContainerStyle={styles.tabScroll}>
            <View style={styles.section}>
              <ThemedText accessibilityRole="header" style={styles.sectionTitle}>
                Patient reported symptoms
              </ThemedText>
              <ThemedText variant="body" style={styles.lede}>
                {chiefComplaint ? `"${chiefComplaint}"` : "The patient has not submitted any symptoms for this appointment."}
              </ThemedText>
              {triage.redFlag ? (
                <ThemedText variant="body" style={styles.redFlag} accessibilityRole="alert">
                  {`Urgent: ${triage.redFlag}`}
                </ThemedText>
              ) : null}
            </View>

            <View>
              {triage.painLevel !== null ? (
                <FactRow icon="activity">{`Pain: ${triage.painLevel} out of 10`}</FactRow>
              ) : null}
              {triage.duration ? (
                <FactRow icon="clock">{`How long: ${triage.duration}`}</FactRow>
              ) : null}
              {triage.submitted ? (
                <FactRow icon="alert">
                  {triage.swelling ? "Facial swelling or gum boil: yes" : "Facial swelling or gum boil: no"}
                </FactRow>
              ) : null}
              <FactRow icon="camera">
                {triage.photoCount > 0
                  ? `${triage.photoCount} intraoral photo${triage.photoCount === 1 ? "" : "s"} sent`
                  : "No intraoral photos sent."}
              </FactRow>
            </View>

            {photosFailed ? (
              <ThemedText variant="footnote" style={styles.roomError} accessibilityRole="alert">
                The photos couldn't be loaded. Check the connection and reopen this tab.
              </ThemedText>
            ) : null}
            {triagePhotos && triagePhotos.length > 0 ? (
              <View style={styles.photoGrid}>
                {triagePhotos.map((p, i) => (
                  <Image
                    key={p.url}
                    source={{ uri: p.url }}
                    style={styles.photoThumb}
                    contentFit="cover"
                    accessibilityLabel={`Intraoral photo ${i + 1}`}
                  />
                ))}
              </View>
            ) : null}
          </ScrollView>
        ) : (
          <ScrollView style={styles.flex} contentContainerStyle={styles.tabScroll}>
            <View style={styles.section}>
              <ThemedText accessibilityRole="header" style={styles.sectionTitle}>
                Tooth chart
              </ThemedText>
              <ThemedText variant="body" style={styles.lede}>
                Tap a tooth to see what is recorded for it.
              </ThemedText>

              {/* Upper Arch */}
              <ThemedText variant="overline" style={styles.archLabel}>
                Upper (18–11, 21–28)
              </ThemedText>
              <View style={styles.archRow}>{UPPER_CHART_ROW.map(renderTooth)}</View>

              {/* Lower Arch */}
              <ThemedText variant="overline" style={styles.archLabel}>
                Lower (48–41, 31–38)
              </ThemedText>
              <View style={styles.archRow}>{LOWER_CHART_ROW.map(renderTooth)}</View>
            </View>

            {/* Selected Tooth Detail */}
            <View style={styles.section}>
              <ThemedText accessibilityRole="header" style={styles.sectionTitle}>
                {toothLabel(selectedTooth)}
              </ThemedText>
              <ThemedText variant="body" style={styles.lede}>
                {chart.isError
                  ? "The chart couldn't be loaded, so nothing can be said about this tooth."
                  : chart.isLoading || !patientId
                  ? patientId ? "Loading the chart…" : "The chart opens once the appointment has loaded."
                  : toothFinding(Array.isArray(chart.data) ? chart.data : [], selectedTooth)}
              </ThemedText>
              <View style={styles.actionPillRow}>
                <Button
                  title="Write prescription"
                  size="sm"
                  variant="secondary"
                  onPress={handleEndAndPrescribe}
                />
              </View>
            </View>
          </ScrollView>
        )}

        {showSummaryModal && (
          <View style={styles.panel}>
            <ThemedText accessibilityRole="header" style={styles.sectionTitle}>
              What to tell the patient
            </ThemedText>
            <ThemedText variant="footnote" style={styles.note}>
              The patient reads exactly this when the visit ends.
            </ThemedText>
            <Input
              label="What you found"
              placeholder="e.g. Sensitivity in the lower left molar"
              value={concludeDiagnosis}
              onChangeText={setConcludeDiagnosis}
            />
            <Input
              label="Advice"
              placeholder="What the patient should do now"
              multiline
              numberOfLines={3}
              value={concludeNotes}
              onChangeText={setConcludeNotes}
            />
            <Input
              label="Plan"
              placeholder="Next steps, if any"
              multiline
              numberOfLines={3}
              value={concludePlan}
              onChangeText={setConcludePlan}
            />
            <ThemedText variant="fieldLabel">Follow-up visit needed</ThemedText>
            <SegmentedControl segments={FOLLOW_UP_OPTIONS} value={concludeFollowUp} onChange={setConcludeFollowUp} />
            <Button
              title="Save and complete visit"
              size="lg"
              loading={isEnding}
              disabled={!canSaveConsult({ diagnosis: concludeDiagnosis, notes: concludeNotes, plan: concludePlan, followUp: concludeFollowUp })}
              onPress={handleEndConsultation}
            />
          </View>
        )}

        {showMessage && (
          <View style={styles.panel}>
            <ThemedText accessibilityRole="header" style={styles.sectionTitle}>
              Message the patient
            </ThemedText>
            <Input
              label=""
              placeholder="Write to the patient…"
              multiline
              maxLength={4000}
              value={messageText}
              onChangeText={setMessageText}
              accessibilityLabel="Message to the patient"
            />
            {messageNote ? (
              <ThemedText variant="footnote" accessibilityRole={messageNote.failed ? "alert" : undefined} style={messageNote.failed ? styles.roomError : styles.note}>
                {messageNote.text}
              </ThemedText>
            ) : null}
            <Button title="Send message" size="lg" loading={sendingMessage} disabled={!messageText.trim()} onPress={sendMessage} />
          </View>
        )}

        {/* Clinician action bar */}
        <View style={styles.controls}>
          {/* Before the call has started there is nothing to end: the join pill above is the one primary action. */}
          {inCall || callStartedAt ? (
            <>
              <Button
                title="End call and write prescription"
                size="lg"
                onPress={handleEndAndPrescribe}
              />
              <Button
                title={showSummaryModal ? "Hide summary form" : "End call and record summary"}
                variant="secondary"
                size="lg"
                onPress={() => setShowSummaryModal(!showSummaryModal)}
              />
            </>
          ) : null}
          <Button
            title={showMessage ? "Hide message box" : "Message patient"}
            variant="ghost"
            size="md"
            onPress={() => setShowMessage(!showMessage)}
          />
        </View>
      </View>
    </SafeAreaView>
  );
}

/** A flat triage fact: 48pt outlined icon and the patient's answer. */
function FactRow({ icon, children }: { icon: AppIconName; children: React.ReactNode }) {
  return (
    <View style={styles.factRow}>
      <IconTile icon={icon} />
      <ThemedText variant="headline" style={styles.factText}>
        {children}
      </ThemedText>
    </View>
  );
}

const TOOTH_SIZE = 38;

const styles = StyleSheet.create({
  actionPillRow: {
    flexDirection: "row",
    marginTop: spacing.xs,
  },
  archLabel: {
    color: colors.secondaryLabel,
    marginTop: spacing.sm,
  },
  archRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.xxs,
    justifyContent: "center",
  },
  callActions: {
    gap: spacing.sm,
    marginTop: spacing.md,
    width: "100%",
  },
  callStage: {
    borderRadius: radius.lg,
    width: "100%",
  },
  container: {
    flex: 1,
    justifyContent: "space-between",
  },
  controls: {
    backgroundColor: colors.background,
    borderTopColor: colors.separator,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: spacing.xs,
    paddingHorizontal: spacing.gutter,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xs,
  },
  factRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: spacing.md,
    minHeight: sizes.row,
    paddingVertical: spacing.sm,
  },
  factText: {
    color: colors.label,
    flex: 1,
    fontSize: 16,
    lineHeight: 24,
  },
  flex: {
    flex: 1,
  },
  headerBlock: {
    gap: spacing.xs,
  },
  hidden: {
    display: "none",
  },
  lede: {
    color: colors.secondaryLabel,
    fontSize: 16,
    lineHeight: 24,
  },
  note: {
    color: colors.secondaryLabel,
  },
  page: {
    flex: 1,
  },
  pageBody: {
    flex: 1,
    gap: spacing.xs,
    paddingHorizontal: spacing.gutter,
    paddingTop: spacing.md,
  },
  pageFooter: {
    paddingHorizontal: spacing.gutter,
    paddingVertical: spacing.sm,
  },
  panel: {
    backgroundColor: colors.background,
    borderTopColor: colors.separator,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: spacing.sm,
    paddingHorizontal: spacing.gutter,
    paddingVertical: spacing.md,
  },
  patientName: {
    color: colors.label,
    flex: 1,
  },
  photoGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  photoThumb: {
    backgroundColor: colors.inkSubtle,
    borderRadius: radius.lg,
    height: 140,
    width: 140,
  },
  preJoin: {
    gap: spacing.md,
    paddingHorizontal: spacing.gutter,
    paddingTop: spacing.md,
    paddingBottom: spacing.lg,
  },
  redFlag: {
    color: colors.danger,
    fontWeight: "600",
  },
  roomError: {
    color: colors.danger,
  },
  safe: {
    backgroundColor: colors.background,
    flex: 1,
  },
  section: {
    gap: spacing.xs,
  },
  sectionTitle: {
    color: colors.label,
    fontSize: 22,
    fontWeight: "600",
    letterSpacing: -0.3,
    lineHeight: 28,
  },
  segmentWrap: {
    paddingHorizontal: spacing.gutter,
    paddingVertical: spacing.xs,
  },
  // The one grey panel on the page: where the picture appears once joined.
  // Tall like a call app's waiting tile, not a short strip.
  streamBox: {
    alignItems: "center",
    backgroundColor: colors.systemBackground,
    borderCurve: "continuous",
    borderRadius: radius.xl,
    gap: spacing.sm,
    height: 260,
    justifyContent: "center",
    width: "100%",
  },
  streamCaption: {
    color: colors.secondaryLabel,
    maxWidth: "80%",
  },
  streamCorner: {
    alignItems: "center",
    backgroundColor: colors.background,
    borderRadius: radius.full,
    bottom: spacing.sm,
    height: 36,
    justifyContent: "center",
    left: spacing.sm,
    position: "absolute",
    width: 36,
  },
  tabScroll: {
    gap: spacing.lg,
    paddingHorizontal: spacing.gutter,
    paddingTop: spacing.md,
    paddingBottom: spacing.lg,
  },
  title: {
    color: colors.label,
    fontSize: 32,
    letterSpacing: -0.8,
    lineHeight: 38,
  },
  topBar: {
    alignItems: "center",
    flexDirection: "row",
    gap: spacing.sm,
    paddingHorizontal: spacing.gutter,
    paddingVertical: spacing.xs,
  },
  toothCapsule: {
    alignItems: "center",
    backgroundColor: colors.background,
    borderColor: colors.separator,
    borderRadius: radius.full,
    borderWidth: 1,
    height: TOOTH_SIZE,
    justifyContent: "center",
    width: TOOTH_SIZE,
  },
  // Chosen tooth: forest ink fill, white number (Wise chip selection).
  toothCapsuleSelected: {
    backgroundColor: colors.ink,
    borderColor: colors.ink,
  },
  toothNumText: {
    color: colors.label,
    fontWeight: "600",
  },
  toothNumTextSelected: {
    color: colors.onInk,
  },
  videoArea: {
    alignItems: "center",
    flex: 1,
    justifyContent: "center",
    padding: spacing.md,
  },
});
