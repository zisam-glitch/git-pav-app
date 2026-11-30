import { useMemo, useState } from "react";
import { FlatList, Image, Pressable, RefreshControl, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { AppIcon, Button, ConfirmSheet, Skeleton, ThemedText, Toast, type AppIconName } from "@/components";
import { usePullToRefresh } from "@/lib/pull-to-refresh";
import { safeHaptics } from "@/lib/haptics";
import { colors, spacing } from "@/theme";
import { useMyAppointments, useCancelAppointmentMutation } from "@/features/hooks/use-dental-api";
import { appointmentClinician, appointmentLocation } from "@/features/booking/appointment-labels";
import { appointmentBadge, isUpcomingBooking } from "@/features/booking/appointment-status";
import { isCancelled, isDraftHold } from "@/lib/domain-enums";
import { cancellationSheetMessage } from "@/features/booking/policies";
import type { AppointmentListItem } from "@/features/booking/booking-types";
import { ukDateLabel, ukTime } from "@/features/booking/uk-time";
import { toLabel } from "@/lib/text";

type VisitTab = "upcoming" | "past";
const TABS = [{ key: "upcoming", label: "Upcoming" }, { key: "past", label: "Past" }] as const;
const CHANNEL_ICON: Record<string, AppIconName> = { video: "video", van: "truck", clinic: "mapPin" };

function BookingRow({ booking, past, onCancel, cancelling }: {
  booking: AppointmentListItem; past: boolean; onCancel: (id: string) => void; cancelling: boolean;
}) {
  const router = useRouter();
  const date = ukDateLabel(new Date(booking.startTimeUtc), { weekday: "short", day: "numeric", month: "short" });
  const time = ukTime(new Date(booking.startTimeUtc));
  const cancelled = isCancelled(booking);
  const status = appointmentBadge(booking);
  const who = booking.dependant ? `For ${booking.dependant.firstName} ${booking.dependant.lastName}` : appointmentClinician(booking);
  return <View style={styles.visit}>
    <Pressable accessibilityRole="button"
      accessibilityLabel={`${booking.service?.name || "Appointment"}, ${date} at ${time}${cancelled ? ", cancelled" : ""}. Open details`}
      onPress={() => router.push({ pathname: "/(patient)/appointments/[id]" as never, params: { id: booking.id } })}
      style={({ pressed }) => [styles.visitLink, pressed && styles.pressed]}>
      <View style={styles.visitIcon}><AppIcon name={CHANNEL_ICON[booking.channel] ?? "calendar"} size={24} color={colors.label} /></View>
      <View style={styles.visitText}>
        <ThemedText style={styles.visitTitle}>{booking.service?.name || "Dental treatment"}</ThemedText>
        <ThemedText style={styles.visitSubtitle}>{date} · {time} · {toLabel(booking.channel)}</ThemedText>
        <ThemedText style={styles.visitSubtitle}>{appointmentLocation(booking)} · {who}</ThemedText>
      </View>
      <View style={styles.visitTrailing}>
        <ThemedText style={[styles.visitStatus, cancelled && styles.cancelledStatus]}>{status.label}</ThemedText>
        <AppIcon name="chevronRight" size={16} color={colors.ink} />
      </View>
    </Pressable>
    {!cancelled && !past && <Pressable accessibilityRole="button" accessibilityLabel={`Cancel ${booking.service?.name || "appointment"} on ${date}`}
      accessibilityState={{ disabled: cancelling }} disabled={cancelling} onPress={() => onCancel(booking.id)}
      style={({ pressed }) => [styles.cancelTarget, pressed && styles.pressed]}>
      <ThemedText style={styles.link}>Cancel booking</ThemedText>
    </Pressable>}
  </View>;
}

export default function PatientAppointmentsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { data: apiAppointments, isLoading, isError, refetch, fetchNextPage, hasNextPage, isFetchingNextPage } = useMyAppointments();
  const cancelMutation = useCancelAppointmentMutation();
  const refresh = usePullToRefresh();
  const [tab, setTab] = useState<VisitTab>("upcoming");
  const [pendingCancel, setPendingCancel] = useState<string | null>(null);
  const [toast, setToast] = useState<{ message: string; tone: "success" | "error" } | null>(null);
  const { upcoming, past } = useMemo(() => {
    const now = Date.now();
    const bookings = apiAppointments ?? [];
    const upcoming = bookings.filter(b => isUpcomingBooking(b, now)).sort((a, b) => +new Date(a.startTimeUtc) - +new Date(b.startTimeUtc));
    const past = bookings.filter(b => !isDraftHold(b) && !upcoming.includes(b)).sort((a, b) => +new Date(b.startTimeUtc) - +new Date(a.startTimeUtc));
    return { upcoming, past };
  }, [apiAppointments]);
  const visits = tab === "upcoming" ? upcoming : past;
  const hasData = apiAppointments !== undefined;
  const initialLoading = isLoading && !hasData;
  const initialError = isError && !hasData;
  const rows = initialLoading || initialError ? [] : visits;
  const book = () => router.push("/(patient)/booking/service-catalog" as never);
  const loadMore = () => { if (hasNextPage && !isFetchingNextPage) fetchNextPage?.(); };
  const confirmCancel = () => {
    if (!pendingCancel) return;
    const id = pendingCancel;
    setPendingCancel(null);
    cancelMutation.mutate(id, {
      onSuccess: () => setToast({ message: "Appointment cancelled", tone: "success" }),
      onError: (err: Error) => setToast({ message: err.message || "Could not cancel the appointment", tone: "error" }),
    });
  };

  return <View style={[styles.screen, { paddingTop: insets.top }]}>
    {toast && <Toast message={toast.message} tone={toast.tone} onDismiss={() => setToast(null)} />}
    <View style={styles.header}>
      <View style={styles.toolbar}>
        <Pressable accessibilityRole="button" accessibilityLabel="Book a new appointment" onPress={book} hitSlop={{ top: 6, bottom: 6 }}
          style={({ pressed }) => [styles.newButton, pressed && styles.pressed]}>
          <AppIcon name="plus" size={20} color={colors.ink} /><ThemedText style={styles.newLabel}>New booking</ThemedText>
        </Pressable>
      </View>
      <ThemedText accessibilityRole="header" style={styles.title}>Bookings</ThemedText>
      <View accessibilityRole="tablist" style={styles.tabs}>
        {TABS.map(item => <Pressable key={item.key} accessibilityRole="tab" accessibilityLabel={item.label} accessibilityState={{ selected: tab === item.key }}
          onPress={() => { if (tab !== item.key) { safeHaptics.impactAsync("light").catch(() => {}); setTab(item.key); } }}
          style={[styles.tab, tab === item.key && styles.selectedTab]}>
          <ThemedText style={[styles.tabLabel, tab === item.key && styles.selectedLabel]}>{item.label}</ThemedText>
        </Pressable>)}
      </View>
    </View>
    <FlatList testID="patient-bookings" data={rows} keyExtractor={item => item.id} extraData={tab}
      contentContainerStyle={styles.list} refreshControl={<RefreshControl refreshing={refresh.refreshing} onRefresh={refresh.onRefresh} />}
      onEndReached={loadMore} onEndReachedThreshold={0.5}
      renderItem={({ item }) => <BookingRow booking={item} past={tab === "past"} onCancel={setPendingCancel} cancelling={cancelMutation.isPending} />}
      ListHeaderComponent={<>
        {isError && hasData && <View style={styles.refreshNotice}>
          <ThemedText accessibilityRole="alert" style={styles.visitSubtitle}>We couldn’t refresh your appointments. Showing the last update.</ThemedText>
          <Pressable accessibilityRole="button" accessibilityLabel="Try again" onPress={() => refetch()} style={styles.retryTarget}><ThemedText style={styles.link}>Try again</ThemedText></Pressable>
        </View>}
        {rows.length > 0 && <View style={styles.listHeading}>
          <ThemedText style={styles.listLabel}>{tab === "upcoming" ? "Soonest first" : "Most recent first"}</ThemedText>
          <ThemedText style={styles.listLabel}>{visits.length}{hasNextPage ? "+" : ""} {visits.length === 1 ? "visit" : "visits"}</ThemedText>
        </View>}
      </>}
      ListEmptyComponent={initialLoading ? <View accessibilityLabel="Loading appointments" style={styles.loading}>
        {[0, 1, 2].map(key => <View key={key} style={styles.skeletonRow}><Skeleton width={48} height={48} borderRadius={24} /><View style={styles.skeletonText}><Skeleton width="75%" height={18} /><Skeleton width="90%" height={14} /></View></View>)}
      </View> : initialError ? <View style={styles.empty}>
        <View style={styles.emptyIcon}><AppIcon name="alert" size={24} color={colors.ink} /></View>
        <ThemedText accessibilityRole="alert" style={styles.emptyBody}>Could not load your appointments. Please try again.</ThemedText>
        <Button title="Try again" onPress={() => refetch()} style={styles.emptyAction} />
      </View> : <View style={styles.empty}>
        <Image source={require("../../../../assets/bookings-empty.png")} style={styles.emptyArtwork} resizeMode="contain" accessibilityIgnoresInvertColors accessible={false} />
        <ThemedText style={styles.emptyTitle}>{tab === "past" ? "No past visits" : past.length ? "No upcoming visits" : "No appointments yet"}</ThemedText>
        <ThemedText style={styles.emptyBody}>{tab === "past" ? "Your completed, missed and cancelled visits will appear here." : "Book a clinic, video or dental van visit."}</ThemedText>
        {tab === "upcoming" && <Button title="Book an appointment" onPress={book} style={styles.emptyAction} />}
      </View>}
      ListFooterComponent={<>
        {isFetchingNextPage && <Skeleton height={72} borderRadius={16} />}
        {hasNextPage && <Button title="Load more visits" variant="ghost" disabled={isFetchingNextPage} onPress={loadMore} />}
        {rows.length > 0 && <Button title="Book another appointment" variant="ghost" onPress={book} style={styles.bookAgain} />}
      </>}
    />
    {pendingCancel && <ConfirmSheet title="Cancel this appointment?" message={cancellationSheetMessage()} confirmLabel="Cancel appointment" cancelLabel="Keep booking"
      variant="destructive" onConfirm={confirmCancel} onCancel={() => setPendingCancel(null)} />}
  </View>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  header: { paddingTop: 8, paddingHorizontal: spacing.gutter, backgroundColor: colors.background },
  toolbar: { height: 40, marginBottom: 16, flexDirection: "row", justifyContent: "flex-end", alignItems: "center" },
  newButton: { minHeight: 32, borderRadius: 16, backgroundColor: colors.accent, flexDirection: "row", gap: 8, paddingHorizontal: 12, alignItems: "center", justifyContent: "center" },
  newLabel: { fontSize: 14, lineHeight: 20, fontWeight: "600", color: colors.ink },
  title: { fontSize: 32, lineHeight: 38, letterSpacing: -0.8, fontWeight: "600", marginBottom: 16 },
  tabs: { minHeight: 44, padding: 4, borderRadius: 22, backgroundColor: "#EEEEED", flexDirection: "row" },
  tab: { minHeight: 36, flex: 1, borderRadius: 18, alignItems: "center", justifyContent: "center", paddingHorizontal: 8 },
  selectedTab: { backgroundColor: colors.background },
  tabLabel: { fontSize: 14, lineHeight: 20, color: colors.ink }, selectedLabel: { fontWeight: "600" },
  list: { paddingTop: 48, paddingHorizontal: spacing.gutter, paddingBottom: 32 },
  listHeading: { flexDirection: "row", justifyContent: "space-between", gap: 12, borderBottomWidth: 1, borderBottomColor: colors.separator, paddingBottom: 10 },
  listLabel: { fontSize: 14, lineHeight: 20, color: colors.secondaryLabel },
  visit: { paddingTop: 16, paddingBottom: 8 },
  visitLink: { flexDirection: "row", alignItems: "flex-start", gap: 16, minHeight: 48 },
  visitIcon: { width: 48, height: 48, borderRadius: 24, borderWidth: 1, borderColor: "#D6D6D3", alignItems: "center", justifyContent: "center" },
  visitText: { flex: 1, gap: 4 }, visitTitle: { fontSize: 16, lineHeight: 22, fontWeight: "600" }, visitSubtitle: { fontSize: 14, lineHeight: 20, color: colors.secondaryLabel },
  visitTrailing: { width: 76, alignItems: "flex-end", gap: 12, paddingTop: 2 }, visitStatus: { fontSize: 12, lineHeight: 18, color: colors.secondaryLabel }, cancelledStatus: { color: colors.danger },
  cancelTarget: { minHeight: 44, marginLeft: 64, alignSelf: "flex-start", justifyContent: "center" },
  link: { color: colors.ink, fontSize: 14, lineHeight: 20, fontWeight: "600", textDecorationLine: "underline" }, pressed: { opacity: 0.7 },
  empty: { alignItems: "center", paddingTop: 48, paddingBottom: 24, gap: 16 },
  emptyArtwork: { width: 220, height: 220, marginBottom: 8 },
  emptyIcon: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.inkSubtle, alignItems: "center", justifyContent: "center", marginBottom: 8 },
  emptyTitle: { fontSize: 20, lineHeight: 26, fontWeight: "600", textAlign: "center" }, emptyBody: { fontSize: 16, lineHeight: 24, color: colors.secondaryLabel, textAlign: "center", maxWidth: 330 },
  emptyAction: { width: "100%", marginTop: 8 },
  loading: { gap: 24 }, skeletonRow: { flexDirection: "row", gap: 16, alignItems: "center" }, skeletonText: { flex: 1, gap: 10 },
  refreshNotice: { gap: 4, marginBottom: 24 }, retryTarget: { minHeight: 44, justifyContent: "center", alignSelf: "flex-start" }, bookAgain: { marginTop: 24 },
});
