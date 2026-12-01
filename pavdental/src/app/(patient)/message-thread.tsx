import { useEffect, useRef, useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Image } from "expo-image";
import { AppIcon, Button, EmptyState, FlowHeader, Skeleton, ThemedText, Toast } from "@/components";
import { pickTriagePhoto } from "@/features/video/pick-photo";
import { uploadMessagePhoto } from "@/features/records/records-api";
import { colors, spacing } from "@/theme";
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
    return frame(<View style={styles.notice}>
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
        {messages.map((m) => (
          <View key={m.id} style={[styles.group, m.mine ? styles.groupMine : styles.groupTheirs]}>
            <ThemedText style={styles.meta}>
              {m.sender} ·{" "}
              {ukDateTimeLabel(new Date(m.sentAtIso), { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
            </ThemedText>
            <View style={[styles.bubble, m.mine ? styles.mine : styles.theirs]}>
              {m.body ? <ThemedText style={m.mine ? styles.bodyMine : styles.body}>{m.body}</ThemedText> : null}
              {m.photos.map((url) => (
                <Image key={url} source={{ uri: url }} style={styles.photo} contentFit="cover" accessibilityLabel="Photo in the conversation" />
              ))}
            </View>
          </View>
        ))}
      </ScrollView>

      <View style={[styles.composer, { paddingBottom: keyboard.visible ? spacing.sm : Math.max(spacing.sm, insets.bottom) }]}>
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
            style={styles.replyInput}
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
  content: { paddingHorizontal: spacing.gutter },
  header: { paddingHorizontal: spacing.gutter, paddingBottom: 8, borderBottomWidth: 1, borderBottomColor: colors.separator },
  subject: { fontSize: 22, lineHeight: 28, letterSpacing: -0.3, fontWeight: "600", color: colors.label, marginTop: 12 },
  loading: { gap: 16, marginTop: 16 },
  notice: { gap: 4, marginTop: 16 },
  linkTarget: { minHeight: 44, justifyContent: "center", alignSelf: "flex-start" },
  link: { color: colors.ink, fontSize: 14, lineHeight: 20, fontWeight: "600", textDecorationLine: "underline" },
  muted: { fontSize: 14, lineHeight: 20, color: colors.secondaryLabel },
  messages: { gap: 16, paddingHorizontal: spacing.gutter, paddingVertical: 16 },
  group: { gap: 4, maxWidth: "85%" },
  groupMine: { alignSelf: "flex-end", alignItems: "flex-end" },
  groupTheirs: { alignSelf: "flex-start", alignItems: "flex-start" },
  meta: { fontSize: 12, lineHeight: 18, color: colors.secondaryLabel },
  bubble: { borderRadius: 20, paddingHorizontal: 16, paddingVertical: 12, gap: 8 },
  mine: { backgroundColor: colors.ink, borderBottomRightRadius: 6 },
  theirs: { backgroundColor: colors.systemBackground, borderBottomLeftRadius: 6 },
  body: { fontSize: 16, lineHeight: 22, color: colors.label },
  bodyMine: { fontSize: 16, lineHeight: 22, color: colors.onInk },
  photo: { borderRadius: 12, height: 200, width: 240 },
  composer: { backgroundColor: colors.background, borderTopColor: colors.separator, borderTopWidth: 1, gap: 8, paddingHorizontal: spacing.gutter, paddingTop: 8 },
  pendingRow: { alignItems: "center", flexDirection: "row", gap: 8 },
  thumb: { borderRadius: 8, height: 48, width: 48 },
  replyRow: { flexDirection: "row", alignItems: "flex-end", gap: 8 },
  replyInput: { flex: 1, minHeight: 44, maxHeight: 120, borderRadius: 22, borderWidth: 1, borderColor: colors.inputUnderline, paddingHorizontal: 16, paddingTop: 11, paddingBottom: 11, fontSize: 16, lineHeight: 22, color: colors.label, fontFamily: "Inter-Regular" },
  roundButton: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
  photoButton: { backgroundColor: colors.inkSubtle },
  sendButton: { backgroundColor: colors.accent },
  sendDisabled: { backgroundColor: colors.inkSubtle },
  disabled: { opacity: 0.5 },
  pressed: { opacity: 0.7 },
});
