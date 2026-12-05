import { useEffect, useRef, useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Image } from "expo-image";
import { AppIcon, Button, EmptyState, FlowHeader, Skeleton, ThemedText, Toast, bottomSpace } from "@/components";
import { pickTriagePhoto } from "@/features/video/pick-photo";
import { uploadMessagePhoto } from "@/features/records/records-api";
import { colors, radius, sizes, spacing } from "@/theme";
import {
  useMessageThread,
  useReplyMessageThreadMutation,
  useMarkMessageThreadReadMutation,
} from "@/features/hooks/use-dental-api";
import { threadMessages } from "@/features/messages/thread";
import { ukDateTimeLabel } from "@/features/booking/uk-time";
import { useAuthKeyboard } from "@/features/auth/auth-form";

// One conversation: the newest messages, oldest first, with earlier ones a tap
// away and a compact reply bar underneath (photo, text, send).

// A new run starts when someone else speaks or ten minutes have passed.
const RUN_GAP_MS = 10 * 60 * 1000;
function startsRun(prev: { sender: string; mine: boolean; sentAtIso: string } | undefined, m: { sender: string; mine: boolean; sentAtIso: string }) {
  if (!prev || prev.sender !== m.sender || prev.mine !== m.mine) return true;
  const gap = Date.parse(m.sentAtIso) - Date.parse(prev.sentAtIso);
  return !(gap >= 0 && gap < RUN_GAP_MS);
}
export default function MessageThreadScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  // While the keyboard is up the bar sits on it; otherwise it clears the home indicator.
  const keyboard = useAuthKeyboard();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, isLoading, isError, error, refetch, hasNextPage, fetchNextPage, isFetchingNextPage } = useMessageThread(id);
  const replyMutation = useReplyMessageThreadMutation();
  const markRead = useMarkMessageThreadReadMutation();
  const [reply, setReply] = useState("");
  // Photos waiting to be sent with the next reply: the stored key and a preview (V53).
  const [pending, setPending] = useState<{ key: string; uri: string }[]>([]);
  const [uploading, setUploading] = useState(false);
  const [focused, setFocused] = useState(false);
  const [toast, setToast] = useState<{ message: string; tone: "success" | "error" } | null>(null);
  const scroller = useRef<ScrollView>(null);

  // pages[0] is the newest page and holds the current subject and read state; later pages are older.
  const thread = data?.pages[0];
  const messages = threadMessages({ messages: data ? [...data.pages].reverse().flatMap((p) => p.messages) : [] });
  const newestId = messages[messages.length - 1]?.id;

  // Opened from a notification for a conversation older than the first page:
  // load further pages until it turns up.
  useEffect(() => {
    if (!thread && id && hasNextPage && !isFetchingNextPage) fetchNextPage();
  }, [thread, id, hasNextPage, isFetchingNextPage]);

  const unread = thread ? !thread.isRead : false;
  useEffect(() => {
    if (unread && id) markRead.mutate(id);
    // Mark read once per thread opened.
  }, [unread, id]);

  // Scroll down for a new message, not when older ones load above.
  useEffect(() => {
    scroller.current?.scrollToEnd({ animated: false });
  }, [newestId]);

  const addPhoto = async () => {
    if (!id || uploading || pending.length >= 4) return;
    const photo = await pickTriagePhoto();
    if (!photo) return;
    setUploading(true);
    try {
      const key = await uploadMessagePhoto(id, photo);
      setPending((p) => [...p, { key, uri: photo.uri }]);
    } catch (err: unknown) {
      setToast({ message: (err instanceof Error && err.message) || "The photo did not upload. Please try again.", tone: "error" });
    } finally {
      setUploading(false);
    }
  };

  const send = async () => {
    const body = reply.trim();
    if ((!body && pending.length === 0) || !id) return;
    try {
      await replyMutation.mutateAsync({ threadId: id, body, attachmentKeys: pending.map((p) => p.key) });
      setReply("");
      setPending([]);
    } catch (err: unknown) {
      // Keep what they typed, and say plainly that it did not send.
      setToast({ message: (err instanceof Error && err.message) || "Your message did not send. Please try again.", tone: "error" });
    }
  };

  const frame = (body: React.ReactNode) => <View style={[styles.container, { paddingTop: insets.top }]}>
    <View style={styles.content}><FlowHeader insetHandled />{body}</View>
  </View>;

  if (isLoading || (!thread && (hasNextPage || isFetchingNextPage))) {
    return frame(<View accessibilityLabel="Loading conversation" style={styles.loading}>
      <Skeleton width="60%" height={28} /><Skeleton height={64} borderRadius={20} /><Skeleton height={64} borderRadius={20} />
    </View>);
  }
  if (isError && data === undefined && !/not found/i.test(error instanceof Error ? error.message : "")) {
    return frame(<View style={styles.notice}>
      <ThemedText accessibilityRole="alert" style={styles.muted}>We couldn't load this conversation. Check your connection and try again.</ThemedText>
      <Pressable accessibilityRole="button" accessibilityLabel="Try again" onPress={() => refetch()} style={styles.linkTarget}>
        <ThemedText style={styles.link}>Try again</ThemedText>
      </Pressable>
    </View>);
  }
  if (!thread) {
    return frame(<View style={[styles.notice, styles.fill]}>
      <EmptyState
        illustration="messages"
        heading="Conversation not found"
        body="It may have been removed."
        actionLabel="Back to messages"
        onAction={() => router.back()}
        icon="message"
      />
    </View>);
  }

  const canSend = (reply.trim().length > 0 || pending.length > 0) && !replyMutation.isPending;

  return (
    <KeyboardAvoidingView style={[styles.container, { paddingTop: insets.top }]} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      {toast ? <Toast message={toast.message} tone={toast.tone} onDismiss={() => setToast(null)} /> : null}
      <View style={styles.header}>
        <FlowHeader insetHandled />
        <ThemedText accessibilityRole="header" style={styles.subject} numberOfLines={2}>{thread.subject}</ThemedText>
      </View>
      <ScrollView ref={scroller} contentContainerStyle={styles.messages} keyboardShouldPersistTaps="handled">
        {hasNextPage ? (
          <Button
            title={isFetchingNextPage ? "Loading…" : "Show earlier messages"}
            variant="ghost"
            size="sm"
            loading={isFetchingNextPage}
            onPress={() => fetchNextPage()}
          />
        ) : null}
        {messages.map((m, i) => (
          <View key={m.id} style={[styles.group, m.mine ? styles.groupMine : styles.groupTheirs]}>
            {/* Alan care chat (Mobbin 87f86008): who and when only where the speaker
                changes or time has passed, not over every bubble */}
            {startsRun(messages[i - 1], m) ? <ThemedText style={styles.meta}>
              {m.sender} ·{" "}
              {ukDateTimeLabel(new Date(m.sentAtIso), { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
            </ThemedText> : null}
            <View style={[styles.bubble, m.mine ? styles.mine : styles.theirs]}>
              {m.body ? <ThemedText style={m.mine ? styles.bodyMine : styles.body}>{m.body}</ThemedText> : null}
              {m.photos.map((url) => (
                <Image key={url} source={{ uri: url }} style={styles.photo} contentFit="cover" accessibilityLabel="Photo in the conversation" />
              ))}
            </View>
          </View>
        ))}
      </ScrollView>

      <View style={[styles.composer, { paddingBottom: keyboard.visible ? spacing.sm : bottomSpace(insets.bottom, spacing.sm) }]}>
        {pending.length > 0 ? (
          <View style={styles.pendingRow}>
            {pending.map((p) => (
              <Image key={p.key} source={{ uri: p.uri }} style={styles.thumb} contentFit="cover" accessibilityLabel="Photo ready to send" />
            ))}
            <Button title="Remove photos" variant="ghost" size="sm" onPress={() => setPending([])} />
          </View>
        ) : null}
        <View style={styles.replyRow}>
          <Pressable accessibilityRole="button" accessibilityLabel={uploading ? "Adding a photo" : "Add a photo"}
            accessibilityState={{ disabled: pending.length >= 4 || uploading, busy: uploading }}
            disabled={pending.length >= 4 || uploading} onPress={addPhoto}
            style={({ pressed }) => [styles.roundButton, styles.photoButton, (pending.length >= 4 || uploading) && styles.disabled, pressed && styles.pressed]}>
            <AppIcon name="camera" size={20} color={colors.ink} />
          </Pressable>
          <TextInput
            style={[styles.replyInput, focused && styles.replyInputFocused]}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            placeholder="Write a reply…"
            placeholderTextColor={colors.tertiaryLabel}
            value={reply}
            onChangeText={setReply}
            multiline
            maxLength={4000}
            accessibilityLabel="Your reply"
          />
          <Pressable accessibilityRole="button" accessibilityLabel="Send" accessibilityState={{ disabled: !canSend, busy: replyMutation.isPending }}
            disabled={!canSend} onPress={send}
            style={({ pressed }) => [styles.roundButton, styles.sendButton, !canSend && styles.sendDisabled, pressed && styles.pressed]}>
            <AppIcon name="arrowUp" size={20} color={canSend ? colors.onAccent : colors.tertiaryLabel} />
          </Pressable>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { backgroundColor: colors.background, flex: 1 },
  content: { flex: 1, paddingHorizontal: spacing.gutter },
  // EmptyState centres itself in the space it is given, so it needs the rest of the screen.
  fill: { flex: 1 },
  // Wise "Email us": back circle, then a large left title 32/38 on the open canvas (no divider).
  header: { paddingHorizontal: spacing.gutter, paddingBottom: 8 },
  subject: { fontSize: 32, lineHeight: 38, letterSpacing: -0.8, fontWeight: "600", color: colors.label, marginTop: 16 },
  loading: { gap: 16, marginTop: 16 },
  notice: { gap: 4, marginTop: 16 },
  linkTarget: { minHeight: 44, justifyContent: "center", alignSelf: "flex-start" },
  link: { color: colors.ink, fontSize: 14, lineHeight: 20, fontWeight: "600", textDecorationLine: "underline" },
  muted: { fontSize: 14, lineHeight: 20, color: colors.secondaryLabel },
  messages: { gap: 12, paddingHorizontal: spacing.gutter, paddingVertical: 16 },
  group: { gap: 4, maxWidth: "85%" },
  groupMine: { alignSelf: "flex-end", alignItems: "flex-end" },
  groupTheirs: { alignSelf: "flex-start", alignItems: "flex-start" },
  meta: { fontSize: 12, lineHeight: 18, color: colors.secondaryLabel },
  // Wise panel radius (16) and colours: ink for your own, the grey panel fill for the practice's.
  bubble: { borderRadius: radius.lg, borderCurve: "continuous", paddingHorizontal: 16, paddingVertical: 12, gap: 8 },
  mine: { backgroundColor: colors.ink, borderBottomRightRadius: radius.xs },
  theirs: { backgroundColor: colors.systemBackground, borderBottomLeftRadius: radius.xs },
  body: { fontSize: 16, lineHeight: 22, color: colors.label },
  bodyMine: { fontSize: 16, lineHeight: 22, color: colors.onInk },
  photo: { borderRadius: 12, height: 200, width: 240 },
  // Wise keeps the field and action on the white canvas with no rule above them.
  composer: { backgroundColor: colors.background, gap: 8, paddingHorizontal: spacing.gutter, paddingTop: 8 },
  pendingRow: { alignItems: "center", flexDirection: "row", gap: 8 },
  thumb: { borderRadius: 8, height: 48, width: 48 },
  replyRow: { flexDirection: "row", alignItems: "flex-end", gap: 8 },
  // 48pt field (sizes.input) with the Wise 1px grey outline, ink 2px when focused.
  replyInput: { flex: 1, minHeight: sizes.input, maxHeight: 120, borderRadius: sizes.input / 2, borderWidth: 1, borderColor: colors.inputUnderline, paddingHorizontal: 16, paddingTop: 13, paddingBottom: 13, fontSize: 16, lineHeight: 22, color: colors.label, fontFamily: "Inter-Regular" },
  replyInputFocused: { borderWidth: 2, borderColor: colors.ink, paddingHorizontal: 15, paddingTop: 12, paddingBottom: 12 },
  roundButton: { width: sizes.input, height: sizes.input, borderRadius: sizes.input / 2, alignItems: "center", justifyContent: "center" },
  photoButton: { backgroundColor: colors.inkSubtle },
  sendButton: { backgroundColor: colors.accent },
  sendDisabled: { backgroundColor: colors.inkSubtle },
  disabled: { opacity: 0.5 },
  pressed: { opacity: 0.7 },
});
