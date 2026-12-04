import { View, StyleSheet, FlatList, Pressable } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { AppIcon, EmptyState, ErrorState, FlowHeader, Skeleton, ThemedText } from "@/components";
import { colors, spacing } from "@/theme";
import { useNotificationHistoryPages } from "@/features/notifications/notification-hooks";
import { routeForNotification } from "@/features/notifications/notification-route";
import { ukDateTimeLabel } from "@/features/booking/uk-time";

// What we have sent to this phone, newest first. Tapping one opens what it is about.
// Layout follows the Wise inbox (Mobbin bee32441): large title, a grey caption
// over a hairline, then text-only rows with the title and date on one line and
// the message below, no icon tile.
export default function NotificationsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { data, isLoading, isError, refetch, fetchNextPage, hasNextPage, isFetchingNextPage } = useNotificationHistoryPages();
  const items = Array.isArray(data) ? data.filter((n) => n.type === "push") : [];

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <FlatList
        data={isLoading || isError ? [] : items}
        keyExtractor={(n) => n.id}
        contentContainerStyle={styles.content}
        ListHeaderComponent={
          <View style={styles.header}>
            <FlowHeader insetHandled />
            <ThemedText accessibilityRole="header" style={styles.title}>Notifications</ThemedText>
            {!isLoading && !isError && items.length > 0 ? (
              <View style={styles.caption}>
                <ThemedText variant="overline">Recent</ThemedText>
              </View>
            ) : null}
          </View>
        }
        onEndReached={() => {
          if (hasNextPage && !isFetchingNextPage) fetchNextPage();
        }}
        onEndReachedThreshold={0.5}
        ListFooterComponent={isFetchingNextPage ? <Skeleton height={72} /> : null}
        renderItem={({ item: n }) => {
          const target = routeForNotification(n.data);
          const when = ukDateTimeLabel(new Date(n.sentAt), {
            day: "numeric",
            month: "short",
            hour: "2-digit",
            minute: "2-digit",
          });
          const body = (
            <View style={styles.row}>
              <View style={styles.dot} />
              <View style={styles.rowText}>
                <View style={styles.rowTop}>
                  <ThemedText variant="headline" style={styles.rowTitle}>{n.title}</ThemedText>
                  <ThemedText variant="footnote" style={styles.rowDate} numberOfLines={1}>{when}</ThemedText>
                </View>
                <ThemedText variant="footnote" style={styles.rowBody}>{n.body}</ThemedText>
              </View>
              {target ? <AppIcon name="chevronRight" size={20} color={colors.label} style={styles.chevron} /> : null}
            </View>
          );
          return target ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${n.title}. ${n.body}. ${when}`}
              onPress={() => router.push(target as never)}
              style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
            >
              {body}
            </Pressable>
          ) : (
            body
          );
        }}
        ListEmptyComponent={
          isLoading ? (
            <Skeleton height={72} />
          ) : isError ? (
            <ErrorState message="We couldn't load your notifications. Check your connection and try again." onRetry={() => refetch()} />
          ) : (
            <EmptyState
              illustration="messages"
              heading="No notifications yet"
              body="Reminders and updates about your visits will appear here."
              icon="bell"
            />
          )
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { backgroundColor: colors.background, flex: 1 },
  content: { paddingHorizontal: spacing.gutter, paddingBottom: 32 },
  header: { marginBottom: spacing.xs },
  // Wise inbox caption: 14pt grey label over a full-width hairline.
  caption: {
    borderBottomColor: colors.separator,
    borderBottomWidth: StyleSheet.hairlineWidth,
    marginTop: spacing.lg,
    paddingBottom: spacing.xs,
  },
  row: { alignItems: "flex-start", flexDirection: "row", gap: spacing.sm, paddingVertical: spacing.md },
  // Small grey marker in the leading column, as Wise draws read items.
  dot: { backgroundColor: colors.separator, borderRadius: 4, height: 8, marginTop: 7, width: 8 },
  rowText: { flex: 1, gap: spacing.xxs },
  rowTop: { alignItems: "baseline", flexDirection: "row", gap: spacing.sm, justifyContent: "space-between" },
  rowTitle: { color: colors.label, flexShrink: 1 },
  rowDate: { color: colors.secondaryLabel, flexShrink: 0, maxWidth: "45%" },
  rowBody: { color: colors.secondaryLabel },
  chevron: { alignSelf: "center" },
  title: { color: colors.label, fontSize: 32, lineHeight: 38, letterSpacing: -0.8, fontWeight: "600", marginTop: 16 },
});
