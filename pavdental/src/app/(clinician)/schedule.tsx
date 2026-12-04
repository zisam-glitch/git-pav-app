import { useState } from "react";
import { View, StyleSheet, ScrollView, ActivityIndicator, RefreshControl, Pressable } from "react-native";
import { usePullToRefresh } from "@/lib/pull-to-refresh";
import { useRouter } from "expo-router";
import { ThemedText, Card, Badge, Button, AppIcon, ChipPill, EmptyState, IconButton, IconTile, ListRow } from "@/components";
import { colors, spacing, radius, sizes } from "@/theme";
import { useMyAppointments } from "@/features/hooks/use-dental-api";
import { useCurrentUser, useAuthStore } from "@/features/auth/auth-store";
import { ukTime } from "@/features/booking/uk-time";
import { triageSummary } from "@/features/video/triage-summary";
import { groupByUkDay } from "@/features/clinician/week-schedule";

export default function ClinicianScheduleScreen() {
  const router = useRouter();
  const currentUser = useCurrentUser();
  // "Today" asks the server for the day; "Next 7 days" asks for everything upcoming and groups it by UK day.
  const [view, setView] = useState<"today" | "week">("today");
  const [videoOnly, setVideoOnly] = useState(false);
  const { data: liveAppointments, isLoading, error, refetch } = useMyAppointments(view === "today" ? { scope: "today" } : undefined);
  const refresh = usePullToRefresh();

  // MB-4: Prevent "Dr. Dr." double prefix
  const rawFirst = currentUser?.firstName || "";
  const rawLast = currentUser?.lastName || "";
  const hasDr = rawFirst.toLowerCase().startsWith("dr.") || rawFirst.toLowerCase().startsWith("dr ");
  const clinicianName = rawFirst
    ? hasDr
      ? `${rawFirst} ${rawLast}`.trim()
      : `Dr. ${rawFirst} ${rawLast}`.trim()
    : "Clinician";

  // MB-4: Real GDC number and role title
  const gdcText = currentUser?.gdcNumber
    ? `GDC #${currentUser.gdcNumber} · ${currentUser?.roleTitle || "Dental Surgeon"}`
    : currentUser?.roleTitle || "Dental Practitioner";

  const sessions = (liveAppointments && liveAppointments.length > 0)
    ? liveAppointments.map((a) => ({
        id: a.id,
        startTimeUtc: a.startTimeUtc,
        channel: a.channel,
        patientId: a.patientId || a.patient?.id,
        // The practice's day and times are UK time, whatever the device is set to.
        time: ukTime(new Date(a.startTimeUtc)),
        type: a.channel,
        // A child booked by their guardian is the one being seen.
        patientName: a.dependant
          ? `${a.dependant.firstName} ${a.dependant.lastName} (${a.dependant.age}y)${a.patient ? `, with ${a.patient.firstName} ${a.patient.lastName}` : ""}`
          : a.patient
          ? `${a.patient.firstName} ${a.patient.lastName}${a.patient.age ? ` (${a.patient.age}y)` : ""}`
          : (a.patientName || "Patient"),
        serviceName: a.service?.name || "",
        // The patient's own triage answer; the service name is not a symptom.
        chiefComplaint: triageSummary(a.triageData, a.intraoralPhotos).complaint || "",
        photosAttached: triageSummary(a.triageData, a.intraoralPhotos).photoCount,
        status: a.status === "confirmed" ? "ready_to_connect" : a.status,
      // The day reads top to bottom in time order, whatever order the server sent it in.
      })).sort((a, b) => a.startTimeUtc.localeCompare(b.startTimeUtc))
    : [];

  type ScheduleSession = (typeof sessions)[number];

  const channelLabel = (type: string) =>
    type === "video" ? "Video consult" : type === "van" ? "Van visit" : "In clinic";

  const renderSession = (s: ScheduleSession) => {
    const isVideo = s.type === "video";
    // A consult already under way (the patient was let in, or the
    // visit started) still needs its room and record.
    const isReady = s.status === "ready_to_connect" || s.status === "in_progress";
    // MB-4: Channel-aware action — video opens the consult room, everything else the record.
    const actionTitle = isVideo ? "Open video consult room" : "Open patient record & notes";
    const openSession = () =>
      isVideo
        ? router.push({
            pathname: "/(clinician)/consult-room",
            params: {
              appointmentId: s.id,
              patientName: s.patientName,
              chiefComplaint: s.chiefComplaint,
            },
          } as never)
        : router.push({
            pathname: "/(clinician)/patient-record",
            params: {
              appointmentId: s.id,
              patientId: s.patientId,
              patientName: s.patientName,
              chiefComplaint: s.chiefComplaint,
              channel: s.type,
            },
          } as never);

    // Wise activity rhythm: what and who on the left, the time (the "amount") on the right.
    const subtitle = s.serviceName || channelLabel(s.type);
    const row = (
      <View style={styles.sessionRow}>
        <IconTile icon={isVideo ? "video" : s.type === "van" ? "truck" : "tooth"} />
        <View style={styles.sessionText}>
          <ThemedText variant="headline" style={styles.sessionTitle}>
            {s.patientName}
          </ThemedText>
          <ThemedText variant="footnote" style={styles.sessionSub}>
            {subtitle}
          </ThemedText>
          {s.chiefComplaint ? (
            <ThemedText variant="footnote" style={styles.sessionSub} numberOfLines={2}>
              {`"${s.chiefComplaint}"`}
            </ThemedText>
          ) : null}
          {s.photosAttached > 0 ? (
            <View style={styles.photoTagRow}>
              <AppIcon name="camera" size={14} color={colors.secondaryLabel} />
              <ThemedText variant="footnote" style={styles.sessionSub}>
                {s.photosAttached} intraoral photo{s.photosAttached === 1 ? "" : "s"} submitted
              </ThemedText>
            </View>
          ) : null}
        </View>
        <View style={styles.sessionTrail}>
          <ThemedText variant="headline" style={styles.sessionTime}>
            {s.time}
          </ThemedText>
          <ThemedText variant="footnote" style={styles.sessionSub}>
            {channelLabel(s.type)}
          </ThemedText>
        </View>
      </View>
    );

    if (!isReady) return <View key={s.id}>{row}</View>;
    return (
      <Pressable
        key={s.id}
        accessibilityRole="button"
        accessibilityLabel={`${actionTitle}: ${s.patientName}, ${s.time}`}
        onPress={openSession}
        style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
      >
        {row}
      </Pressable>
    );
  };

  const weekGroups = groupByUkDay(sessions, { channel: videoOnly ? "video" : undefined });
  const weekCount = weekGroups.reduce((n, g) => n + g.items.length, 0);

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refresh.refreshing} onRefresh={refresh.onRefresh} />}
      >
        <View style={styles.titleRow}>
          <ThemedText variant="largeTitle" accessibilityRole="header" style={styles.pageTitle}>
            Schedule
          </ThemedText>
          <IconButton
            icon="profile"
            variant="soft"
            label="Settings and sign out"
            onPress={() => router.push("/(clinician)/clinician-settings" as never)}
          />
        </View>
        {/* Clinician identity (MB-4: No clipping at 320/375px) */}
        <View style={styles.docRow}>
          <View style={styles.avatar}>
            <ThemedText variant="headline" style={styles.avatarText}>
              {clinicianName.split(" ").pop()?.[0] || "D"}
            </ThemedText>
          </View>
          <View style={styles.docInfo}>
            <ThemedText variant="headline" style={styles.docName}>
              {clinicianName}
            </ThemedText>
            <ThemedText variant="footnote" style={styles.gdcSubtext}>
              {gdcText}
            </ThemedText>
            <Badge label="Clinical duty active" variant="success" />
          </View>
        </View>

        <ListRow
          inset="flush"
          title="Patient messages"
          left={<IconTile icon="message" />}
          chevron
          onPress={() => router.push("/(clinician)/inbox" as never)}
        />

        {/* Schedule Section */}
        <View style={styles.section}>
          {/* Wise filter chips: outlined white pills, ink fill when selected. */}
          <View style={styles.viewToggle}>
            <ChipPill label="Today" selected={view === "today"} onPress={() => setView("today")} />
            <ChipPill label="Next 7 days" selected={view === "week"} onPress={() => setView("week")} />
            {view === "week" ? (
              <ChipPill
                label={videoOnly ? "Video only: on" : "Video only"}
                selected={videoOnly}
                onPress={() => setVideoOnly((v) => !v)}
              />
            ) : null}
          </View>
          {/* Grey date caption over a hairline, as Wise heads each day of activity. */}
          <ThemedText variant="overline" accessibilityRole="header" style={styles.sectionTitle}>
            {view === "today"
              ? `Today's consultations & visits (${sessions.length} patient${sessions.length !== 1 ? "s" : ""})`
              : `Next 7 days (${weekCount} ${videoOnly ? "video consult" : "visit"}${weekCount !== 1 ? "s" : ""})`}
          </ThemedText>

          {isLoading ? (
            <View style={styles.loadingRow}>
              <ActivityIndicator color={colors.ink} size="small" />
              <ThemedText variant="body" style={styles.loadingText}>
                Loading daily schedule…
              </ThemedText>
            </View>
          ) : error ? (
            <View style={styles.errorPanel}>
              <ThemedText variant="headline" style={styles.errorTitle}>
                Could not load consultations
              </ThemedText>
              <ThemedText variant="caption" style={styles.errorBody}>
                {view === "today" ? "An error occurred while fetching your rota for today." : "An error occurred while fetching your next 7 days."}
              </ThemedText>
              <Button title="Try again" size="sm" variant="secondary" onPress={() => refetch()} />
            </View>
          ) : view === "week" ? (
            <View style={styles.weekList}>
              {weekGroups.map((g) => (
                <View key={g.date} style={styles.dayGroup}>
                  <ThemedText variant="overline" style={styles.sectionTitle} accessibilityRole="header">
                    {g.label}
                  </ThemedText>
                  {g.items.length === 0 ? (
                    <ThemedText variant="caption" style={styles.dayEmpty}>
                      {videoOnly ? "No video consults" : "Nothing booked"}
                    </ThemedText>
                  ) : (
                    <View>{g.items.map(renderSession)}</View>
                  )}
                </View>
              ))}
            </View>
          ) : sessions.length === 0 ? (
            <EmptyState
              illustration="schedule"
              heading="No consultations scheduled"
              body="Appointments booked by patients will appear here."
              icon="calendar"
            />
          ) : (
            <View>{sessions.map(renderSession)}</View>
          )}
        </View>

        {/* Portal Role Switcher for Simulator Verification (development opt-in only) */}
        {__DEV__ && process.env.EXPO_PUBLIC_ENABLE_ROLE_SWITCHER === "true" ? (
          <Card style={styles.roleCard}>
            <ThemedText variant="caption" style={styles.roleHint}>
              Switch mobile portal (Demo Verification)
            </ThemedText>
            <View style={styles.roleBtnRow}>
              <Button
                title="Patient portal"
                icon={<AppIcon name="arrowLeft" size={16} color={colors.ink} />}
                variant="secondary"
                size="sm"
                onPress={() => {
                  useAuthStore.getState().updateUser({
                    role: "patient",
                    email: "patient@example.test",
                    firstName: "Test",
                    lastName: "Patient",
                  });
                  router.replace("/(patient)/(tabs)/home" as never);
                }}
              />
              <Button
                title="Operator van"
              arrow
                variant="secondary"
                size="sm"
                onPress={() => {
                  useAuthStore.getState().updateUser({
                    role: "operator",
                    email: "operator@example.test",
                    firstName: "Test",
                    lastName: "Operator",
                  });
                  router.replace("/(operator)/route" as never);
                }}
              />
            </View>
          </Card>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  titleRow: { alignItems: "center", flexDirection: "row", justifyContent: "space-between" },
  pageTitle: { flex: 1, fontSize: 32, lineHeight: 38 },
  dayEmpty: { color: colors.secondaryLabel, paddingVertical: spacing.xs },
  dayGroup: { gap: 0 },
  weekList: { gap: spacing.lg },
  viewToggle: { flexDirection: "row", flexWrap: "wrap", gap: spacing.xs },
  // 48pt outlined circle, as at the start of every Wise list row.
  avatar: {
    alignItems: "center",
    backgroundColor: colors.background,
    borderColor: colors.separator,
    borderRadius: radius.full,
    borderWidth: 1,
    height: sizes.iconTile,
    justifyContent: "center",
    width: sizes.iconTile,
  },
  avatarText: {
    color: colors.label,
  },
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
  docInfo: {
    flex: 1,
    gap: spacing.xxs,
    minWidth: 140,
  },
  docName: {
    color: colors.label,
  },
  docRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: spacing.md,
    minHeight: sizes.row,
  },
  errorBody: {
    color: colors.secondaryLabel,
    textAlign: "center",
  },
  // One grey panel for the single failure notice.
  errorPanel: {
    alignItems: "center",
    backgroundColor: colors.systemBackground,
    borderCurve: "continuous",
    borderRadius: radius.xl,
    gap: spacing.xs,
    padding: spacing.lg,
  },
  errorTitle: {
    color: colors.danger,
  },
  gdcSubtext: {
    color: colors.secondaryLabel,
  },
  loadingRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: spacing.sm,
    justifyContent: "center",
    paddingVertical: spacing.xl,
  },
  loadingText: {
    color: colors.secondaryLabel,
  },
  photoTagRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: spacing.xxs,
  },
  section: {
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  // Wise date caption: 14pt grey, a hairline under it, rows follow.
  sectionTitle: {
    borderBottomColor: colors.separator,
    borderBottomWidth: StyleSheet.hairlineWidth,
    color: colors.secondaryLabel,
    marginTop: spacing.sm,
    paddingBottom: spacing.sm,
  },
  // Flat Wise row: outlined icon, semibold name, grey details, chevron.
  sessionRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: spacing.md,
    minHeight: sizes.row,
    paddingVertical: spacing.sm,
  },
  sessionText: {
    flex: 1,
    gap: 2,
  },
  sessionTitle: {
    color: colors.label,
  },
  sessionTrail: {
    alignItems: "flex-end",
    alignSelf: "flex-start",
    gap: 2,
    paddingTop: spacing.xxs,
  },
  sessionTime: {
    color: colors.label,
  },
  sessionSub: {
    color: colors.secondaryLabel,
  },
  roleCard: {
    backgroundColor: colors.systemBackground,
    borderCurve: "continuous",
    borderRadius: radius.lg,
    gap: spacing.xs,
    marginTop: spacing.md,
    padding: spacing.md,
  },
  roleHint: {
    color: colors.secondaryLabel,
    fontWeight: "600",
  },
  roleBtnRow: {
    flexDirection: "row",
    gap: spacing.sm,
    justifyContent: "space-between",
    marginTop: spacing.xs,
  },
});
