import { useRouter } from "expo-router";
import { useState } from "react";
import { FlatList, KeyboardAvoidingView, Modal, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ukDateLabel } from "@/features/booking/uk-time";
import { usePullToRefresh } from "@/lib/pull-to-refresh";
import { safeHaptics } from "@/lib/haptics";
import { AppIcon, Button, EmergencyTriageModal, EmptyState, Input, Skeleton, ThemedText, Toast } from "@/components";
import { colors, spacing } from "@/theme";
import { useCreateMessageThreadMutation, useMessageThreads, usePracticeHours } from "@/features/hooks/use-dental-api";
import { useAuthKeyboard } from "@/features/auth/auth-form";

// Secure inbox. Header follows Bookings (New pill, large title); search and
// rows follow Wise Team (Mobbin d0cc9388) and Payment requests (da0c60b4);
// the compose sheet follows Wise "Email us" (f83db0df).

export interface ThreadListItem {
  id: string;
  subject: string;
  from: string;
  preview: string;
  sentAtIso: string;
  isRead: boolean;
  hasAttachment: boolean;
}

type Recipient = "practice" | "care_team";
const RECIPIENTS: { key: Recipient; label: string; a11y: string }[] = [
  { key: "practice", label: "Practice team", a11y: "Send to the practice team" },
  { key: "care_team", label: "Your dentist", a11y: "Send to your dentist" },
];

export default function MessagesScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const keyboard = useAuthKeyboard();
  const [query, setQuery] = useState("");
  const [showTriage, setShowTriage] = useState(false);
  const [toast, setToast] = useState<{ message: string; tone: "success" | "error" } | null>(null);

  // New message compose state
  const [isComposing, setIsComposing] = useState(false);
  const [newSubject, setNewSubject] = useState("");
  const [newBody, setNewBody] = useState("");
  const [newRecipientType, setNewRecipientType] = useState<Recipient>("practice");

  const { hoursText } = usePracticeHours();
  const { data: rawThreads, isLoading, isError, refetch, fetchNextPage, hasNextPage, isFetchingNextPage } = useMessageThreads();
  const createMutation = useCreateMessageThreadMutation();
  const refresh = usePullToRefresh();
  const loaded = rawThreads !== undefined;

  const threads: ThreadListItem[] = Array.isArray(rawThreads)
    ? rawThreads.map((t: any) => ({
        id: t.id,
        subject: t.subject || "Care team message",
        from: t.from || (t.clinicianName ? `${t.clinicianName}${t.clinicianRole ? ` (${t.clinicianRole})` : ""}` : "Pav Dental care team"),
        preview: t.preview || (t.messages?.[t.messages.length - 1]?.body ?? ""),
        sentAtIso: t.sentAtIso || t.updatedAt || new Date().toISOString(),
        isRead: Boolean(t.isRead),
        hasAttachment: Boolean(t.hasAttachment),
      }))
    : [];

  const filtered = threads.filter((m) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return m.subject.toLowerCase().includes(q) || m.from.toLowerCase().includes(q) || m.preview.toLowerCase().includes(q);
  });

  const unreadCount = threads.filter((m) => !m.isRead).length;

  // The conversation opens on its own screen, which marks it read.
  const openMessage = (msg: ThreadListItem) => {
    router.push({ pathname: "/(patient)/message-thread" as never, params: { id: msg.id } });
  };

  const closeCompose = () => setIsComposing(false);

  const handleCreateThread = async () => {
    if (!newSubject.trim() || !newBody.trim()) return;
    try {
      await createMutation.mutateAsync({ subject: newSubject.trim(), body: newBody.trim(), recipientType: newRecipientType });
      safeHaptics.notificationAsync("success").catch(() => {});
      setToast({ message: newRecipientType === "care_team" ? "Message sent to your care team" : "Message sent to practice team", tone: "success" });
      setIsComposing(false);
      setNewSubject("");
      setNewBody("");
      refetch();
    } catch (err: any) {
      // Keep what they wrote and say plainly that it did not send.
      setToast({ message: err?.message || "Your message did not send. Please try again.", tone: "error" });
    }
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      {toast ? <Toast message={toast.message} tone={toast.tone} onDismiss={() => setToast(null)} /> : null}
      <FlatList
        data={!isLoading && !(isError && !loaded) ? filtered : []}
        keyExtractor={(msg) => msg.id}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={refresh.refreshing} onRefresh={refresh.onRefresh} />}
        onEndReached={() => {
          if (hasNextPage && !isFetchingNextPage) fetchNextPage();
        }}
        onEndReachedThreshold={0.5}
        ListHeaderComponent={<>
          <View style={styles.toolbar}>
            <Pressable accessibilityRole="button" accessibilityLabel="New message" onPress={() => setIsComposing(true)} hitSlop={{ top: 6, bottom: 6 }}
              style={({ pressed }) => [styles.newButton, pressed && styles.pressed]}>
              <AppIcon name="plus" size={20} color={colors.ink} />
              <ThemedText style={styles.newLabel}>New message</ThemedText>
            </Pressable>
          </View>
          <ThemedText accessibilityRole="header" style={styles.title}>Messages</ThemedText>

          {/* Dental emergency symptom check */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Check urgent dental symptoms"
            onPress={() => {
              safeHaptics.impactAsync("medium").catch(() => {});
              setShowTriage(true);
            }}
            style={({ pressed }) => [styles.emergency, pressed && styles.pressed]}
          >
            <View style={styles.emergencyIcon}><AppIcon name="alert" size={20} color={colors.danger} /></View>
            <View style={styles.flex}>
              <ThemedText style={styles.rowTitle}>Dental emergency?</ThemedText>
              <ThemedText style={styles.muted}>
                Pain, swelling, or trauma? Call 999 or attend A&E for acute emergencies. For urgent advice call 111.
              </ThemedText>
            </View>
            <AppIcon name="chevronRight" size={16} color={colors.ink} />
          </Pressable>

          <View style={styles.search}>
            {/* Wise activity search (Mobbin 5dc18076): a filled grey pill with a leading magnifier */}
            <Input label="" placeholder="Search messages" value={query} onChangeText={setQuery} accessibilityLabel="Search messages"
              leftSlot={<AppIcon name="search" size={20} color={colors.secondaryLabel} />} fieldStyle={styles.searchField} />
          </View>
          <View style={styles.hours}>
            <AppIcon name="clock" size={16} color={colors.secondaryLabel} />
            <ThemedText style={[styles.small, styles.flex]}>
              Practice hours: {hoursText}. Responses typically within 1 business day.
            </ThemedText>
          </View>

          {isError && loaded ? <View style={styles.notice}>
            <ThemedText accessibilityRole="alert" style={styles.muted}>We couldn’t refresh your messages. Showing the last update.</ThemedText>
            <Pressable accessibilityRole="button" accessibilityLabel="Try again" onPress={() => refetch()} style={styles.linkTarget}>
              <ThemedText style={styles.link}>Try again</ThemedText>
            </Pressable>
          </View> : null}

          {filtered.length > 0 ? <View style={styles.listHeading}>
            <ThemedText style={styles.muted}>{query.trim() ? "Matching conversations" : "Newest first"}</ThemedText>
            {unreadCount > 0 ? <ThemedText style={styles.newCount}>{`${unreadCount} new`}</ThemedText> : null}
          </View> : null}
        </>}
        renderItem={({ item: msg }) => {
          const unread = !msg.isRead;
          return (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Message from ${msg.from}: ${msg.subject}`}
              accessibilityHint={unread ? "Unread" : undefined}
              onPress={() => openMessage(msg)}
              style={({ pressed }) => [styles.row, pressed && styles.pressed]}
            >
              <View style={[styles.leadDot, unread && styles.leadDotUnread]} />
              <View style={styles.flex}>
                <View style={styles.rowTop}>
                  <ThemedText style={[styles.from, unread && styles.fromUnread]} numberOfLines={1}>{msg.from}</ThemedText>
                  <ThemedText style={styles.date}>{ukDateLabel(new Date(msg.sentAtIso), { day: "numeric", month: "short" })}</ThemedText>
                </View>
                <ThemedText style={[styles.subject, unread && styles.subjectUnread]} numberOfLines={1}>{msg.subject}</ThemedText>
                <ThemedText style={styles.muted} numberOfLines={2}>{msg.preview}</ThemedText>
                {msg.hasAttachment ? <View style={styles.attachRow}>
                  <AppIcon name="image" size={16} color={colors.secondaryLabel} />
                  <ThemedText style={styles.small}>Attachment</ThemedText>
                </View> : null}
              </View>
            </Pressable>
          );
        }}
        ListEmptyComponent={
          isLoading ? (
            <View accessibilityLabel="Loading messages" style={styles.loading}>
              {[0, 1, 2].map((k) => <View key={k} style={styles.skeletonRow}>
                <Skeleton width={48} height={48} borderRadius={24} />
                <View style={styles.flex}><Skeleton width="60%" height={18} /><Skeleton width="90%" height={14} /></View>
              </View>)}
            </View>
          ) : isError && !loaded ? (
            <View style={styles.notice}>
              <ThemedText accessibilityRole="alert" style={styles.muted}>We couldn't load your messages. Check your connection and try again.</ThemedText>
              <Pressable accessibilityRole="button" accessibilityLabel="Try again" onPress={() => refetch()} style={styles.linkTarget}>
                <ThemedText style={styles.link}>Try again</ThemedText>
              </Pressable>
            </View>
          ) : (
            <View style={styles.empty}>
              <EmptyState
                illustration="messages"
                heading={query ? "No messages found" : "Your inbox is clear"}
                body={query ? `Nothing matches “${query}”.` : "Messages and updates from your dental care team will appear here."}
                actionLabel={query ? undefined : "Send a message"}
                onAction={query ? undefined : () => setIsComposing(true)}
                icon="message"
              />
            </View>
          )
        }
        ListFooterComponent={isFetchingNextPage ? <Skeleton height={64} borderRadius={16} /> : null}
      />

      {/* Frame 6: emergency triage modal */}
      <EmergencyTriageModal visible={showTriage} onClose={() => setShowTriage(false)} />

      {/* Frame 7: new message, full screen like Wise "Email us", with the fields and Send kept above the keyboard */}
      <Modal visible={isComposing} animationType="slide" presentationStyle="fullScreen" onRequestClose={closeCompose}>
        <KeyboardAvoidingView style={[styles.sheet, { paddingTop: insets.top }]} behavior={Platform.OS === "ios" ? "padding" : undefined}>
          <ScrollView contentContainerStyle={styles.sheetContent} keyboardShouldPersistTaps="handled">
            <Pressable accessibilityRole="button" accessibilityLabel="Cancel" onPress={closeCompose} style={({ pressed }) => [styles.close, pressed && styles.pressed]}>
              <AppIcon name="close" size={16} color={colors.ink} />
            </Pressable>
            <ThemedText accessibilityRole="header" style={styles.title}>New message</ThemedText>
            <ThemedText style={styles.sheetIntro}>Your message goes to the Pav Dental team securely. For emergencies, call 999 or 111.</ThemedText>

            <ThemedText style={styles.fieldLabel}>Who is this for?</ThemedText>
            <View accessibilityRole="radiogroup" style={styles.segments}>
              {RECIPIENTS.map((r) => {
                const selected = newRecipientType === r.key;
                return <Pressable key={r.key} accessibilityRole="radio" accessibilityLabel={r.a11y} accessibilityState={{ selected, checked: selected }}
                  onPress={() => setNewRecipientType(r.key)} style={[styles.segment, selected && styles.segmentSelected]}>
                  <ThemedText style={[styles.segmentLabel, selected && styles.segmentLabelSelected]}>{r.label}</ThemedText>
                </Pressable>;
              })}
            </View>

            <Input label="Subject" placeholder="e.g. Question about appointment or care" value={newSubject} onChangeText={setNewSubject} />
            <Input label="Message" placeholder="Type your message here…" value={newBody} onChangeText={setNewBody} multiline maxLength={4000} />
          </ScrollView>
          <View style={[styles.sheetFooter, { paddingBottom: keyboard.visible ? spacing.sm : Math.max(spacing.md, insets.bottom) }]}>
            <Button
              title={createMutation.isPending ? "Sending…" : "Send message"}
              variant="primary"
              size="lg"
              disabled={!newSubject.trim() || !newBody.trim() || createMutation.isPending}
              onPress={handleCreateThread}
            />
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { paddingTop: 8, paddingHorizontal: spacing.gutter, paddingBottom: 32 },
  // Top bar row: 40pt tall like Wise's back/close circle row, action pinned top-right.
  toolbar: { height: 40, marginBottom: 16, flexDirection: "row", justifyContent: "flex-end", alignItems: "center" },
  newButton: { height: 40, borderRadius: 20, backgroundColor: colors.accent, flexDirection: "row", gap: 8, paddingLeft: 12, paddingRight: 16, alignItems: "center", justifyContent: "center" },
  newLabel: { fontSize: 14, lineHeight: 20, fontWeight: "600", color: colors.ink },
  title: { fontSize: 32, lineHeight: 38, letterSpacing: -0.8, fontWeight: "600", color: colors.label, marginBottom: 16 },
  flex: { flex: 1, gap: 2 },
  pressed: { opacity: 0.7 },
  emergency: { flexDirection: "row", alignItems: "center", gap: 16, padding: 16, borderRadius: 16, backgroundColor: colors.systemBackground },
  emergencyIcon: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.dangerSubtle, alignItems: "center", justifyContent: "center" },
  search: { marginTop: 16 },
  searchField: { borderRadius: 24, borderColor: colors.inkSubtle, backgroundColor: colors.inkSubtle },
  hours: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 12 },
  notice: { gap: 4, marginTop: 16 },
  linkTarget: { minHeight: 44, justifyContent: "center", alignSelf: "flex-start" },
  link: { color: colors.ink, fontSize: 14, lineHeight: 20, fontWeight: "600", textDecorationLine: "underline" },
  listHeading: { flexDirection: "row", justifyContent: "space-between", marginTop: 32, borderBottomWidth: 1, borderBottomColor: colors.separator, paddingBottom: 10 },
  newCount: { fontSize: 14, lineHeight: 20, fontWeight: "600", color: colors.ink },
  // Wise Inbox (Mobbin bee32441): airy rows, date top-right in 14pt grey
  row: { flexDirection: "row", alignItems: "flex-start", gap: 14, paddingVertical: 16 },
  // Wise Inbox: a small dot leads each row, ink when unread.
  leadDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.tertiaryLabel, marginTop: 7 },
  leadDotUnread: { backgroundColor: colors.ink },
  rowTop: { flexDirection: "row", alignItems: "baseline", gap: 8 },
  from: { flex: 1, fontSize: 14, lineHeight: 20, color: colors.secondaryLabel },
  fromUnread: { color: colors.label, fontWeight: "600" },
  subject: { fontSize: 16, lineHeight: 22, color: colors.label },
  subjectUnread: { fontWeight: "600" },
  rowTitle: { fontSize: 16, lineHeight: 22, fontWeight: "600", color: colors.label },
  muted: { fontSize: 14, lineHeight: 20, color: colors.secondaryLabel },
  small: { fontSize: 12, lineHeight: 18, color: colors.secondaryLabel },
  date: { fontSize: 14, lineHeight: 20, color: colors.secondaryLabel },
  attachRow: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 4 },
  loading: { gap: 24, marginTop: 32 },
  skeletonRow: { flexDirection: "row", gap: 16, alignItems: "center" },
  empty: { marginTop: 32 },
  sheet: { flex: 1, backgroundColor: colors.sheet },
  sheetContent: { paddingHorizontal: spacing.gutter, paddingTop: spacing.xs, paddingBottom: 24, gap: 16 },
  close: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.inkSubtle, alignItems: "center", justifyContent: "center" },
  sheetIntro: { fontSize: 16, lineHeight: 24, color: colors.secondaryLabel, marginTop: -8 },
  fieldLabel: { fontSize: 14, lineHeight: 20, fontWeight: "600", color: colors.label, marginBottom: -8 },
  segments: { minHeight: 44, padding: 4, borderRadius: 22, backgroundColor: "#EEEEED", flexDirection: "row" },
  segment: { minHeight: 36, flex: 1, borderRadius: 18, alignItems: "center", justifyContent: "center", paddingHorizontal: 8 },
  segmentSelected: { backgroundColor: colors.background },
  segmentLabel: { fontSize: 14, lineHeight: 20, color: colors.ink },
  segmentLabelSelected: { fontWeight: "600" },
  sheetFooter: { paddingHorizontal: spacing.gutter, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.separator, backgroundColor: colors.sheet },
});
