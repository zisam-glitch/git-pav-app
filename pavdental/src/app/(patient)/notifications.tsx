import { View, StyleSheet, FlatList } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { EmptyState, ErrorState, FlowHeader, IconTile, ListRow, Skeleton, ThemedText } from "@/components";
import { colors, spacing } from "@/theme";
import { useNotificationHistoryPages } from "@/features/notifications/notification-hooks";
import { routeForNotification } from "@/features/notifications/notification-route";
import { ukDateTimeLabel } from "@/features/booking/uk-time";

// What we have sent to this phone, newest first. Tapping one opens what it is about.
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
          </View>
        }
        onEndReached={() => {
          if (hasNextPage && !isFetchingNextPage) fetchNextPage();
        }}
        onEndReachedThreshold={0.5}
        ListFooterComponent={isFetchingNextPage ? <Skeleton height={72} /> : null}
        renderItem={({ item: n }) => {
          const target = routeForNotification(n.data);
          return (
            <ListRow
              inset="flush"
              title={n.title}
              subtitle={`${n.body}\n${ukDateTimeLabel(new Date(n.sentAt), {
                day: "numeric",
                month: "short",
                hour: "2-digit",
                minute: "2-digit",
              })}`}
              left={<IconTile icon="bell" />}
              chevron={!!target}
              onPress={target ? () => router.push(target as never) : undefined}
            />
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
  header: { marginBottom: 16 },
  title: { color: colors.label, fontSize: 32, lineHeight: 38, letterSpacing: -0.8, fontWeight: "600", marginTop: 16 },
});
