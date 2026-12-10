import { useEffect, useMemo, useState, type ReactNode } from "react";
import Svg, { Rect } from "react-native-svg";
import { Image, Pressable, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { useFonts } from "expo-font";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery } from "@tanstack/react-query";
import { AppIcon, EmergencyTriageModal, ErrorState, Skeleton, ThemedText, type AppIconName } from "@/components";
import { colors, spacing } from "@/theme";
import { sz } from "@/theme/scale";
import { usePullToRefresh } from "@/lib/pull-to-refresh";
import { useScreenFocused, useScreenPollInterval } from "@/lib/app-focus";
import { safeHaptics } from "@/lib/haptics";
import { formatGbp } from "@/lib/money";
import { useCurrentUser } from "@/features/auth/auth-store";
import { useServices, useRewards, useMyAppointments, usePatientProfile } from "@/features/hooks/use-dental-api";
import { useCurrentConsents, useDependants, usePaymentMethods } from "@/features/account/account-hooks";
import { useNotificationPreferences } from "@/features/notifications/notification-hooks";
import { useAppLockStore } from "@/features/app-lock/app-lock-store";
import { HomeSetupActions } from "@/features/onboarding/home-setup-actions";
import { homeSetupActions } from "@/features/onboarding/home-actions";
import { useHomeActionProgress, useHomeActionProgressStore } from "@/features/onboarding/home-action-progress";
import { useBookingStore } from "@/features/booking/booking-store";
import { bookingChannelFor, firstBookingStep } from "@/features/booking/start-booking";
import { appointmentBadge, isUpcomingBooking, nextVisit } from "@/features/booking/appointment-status";
import { appointmentLocation } from "@/features/booking/appointment-labels";
import { ukDateLabel } from "@/features/booking/uk-time";
import type { DentalService } from "@/features/booking/booking-types";
import { fetchActiveVanRequest } from "@/features/van/van-api";

const CATEGORIES = [
  { key: "all", label: "All" }, { key: "checkup", label: "Checkup" },
  { key: "hygiene", label: "Hygiene" }, { key: "emergency", label: "Emergency" },
  { key: "restorative", label: "Restorative" }, { key: "cosmetic", label: "Aesthetics" },
] as const;
type CategoryKey = typeof CATEGORIES[number]["key"];

function HomePill({ title, onPress, primary = false, testID }: { title: string; onPress: () => void; primary?: boolean; testID?: string }) {
  return <Pressable hitSlop={{ top: 6, bottom: 6 }} testID={testID} accessibilityRole="button" accessibilityLabel={title}
    onPress={onPress} style={({ pressed }) => [styles.pill, primary && styles.primaryPill, pressed && styles.pressed]}>
    <ThemedText style={styles.pillLabel}>{title}</ThemedText>
  </Pressable>;
}
function RefreshWarning({ title, onRetry }: { title: string; onRetry: () => void }) {
  return <View style={styles.refreshWarning}>
    <ThemedText accessibilityRole="alert" style={styles.rowSubtitle}>{title}</ThemedText>
    <Pressable accessibilityRole="button" accessibilityLabel={`Try again. ${title}`} onPress={onRetry} style={styles.retryTarget}>
      <ThemedText style={styles.sectionLink}>Try again</ThemedText>
    </Pressable>
  </View>;
}
function SectionTitle({ title, action, onPress }: { title: string; action?: string; onPress?: () => void }) {
  return <View style={styles.sectionHeading}>
    <ThemedText accessibilityRole="header" style={styles.sectionTitle}>{title}</ThemedText>
    {action && <Pressable accessibilityRole="button" accessibilityLabel={`${action} ${title.toLowerCase()}`} onPress={onPress} hitSlop={8}>
      <ThemedText style={styles.sectionLink}>{action}</ThemedText>
    </Pressable>}
  </View>;
}
function HomeRow({ title, subtitle, icon, onPress, label, right }: { title: string; subtitle?: string; icon: AppIconName; onPress: () => void; label?: string; right?: ReactNode }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label ?? [title, subtitle].filter(Boolean).join(", ")}
    onPress={onPress} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
    <View style={styles.rowIcon}><AppIcon name={icon} size={24} color={colors.label} /></View>
    <View style={styles.rowText}><ThemedText style={styles.rowTitle}>{title}</ThemedText>
      {subtitle && <ThemedText style={styles.rowSubtitle}>{subtitle}</ThemedText>}
    </View>
    {right ?? <AppIcon name="chevronRight" size={16} color={colors.ink} />}
  </Pressable>;
}
function OverviewCard({ title, heading, detail, icon, onPress, disabled = false, newBooking = false }: { title: string; heading: string; detail: string; icon: AppIconName; onPress: () => void; disabled?: boolean; newBooking?: boolean }) {
  const [size, setSize] = useState({ width: 258, height: 208 });
  return <Pressable onLayout={({ nativeEvent: { layout } }) => setSize(previous => previous.width === layout.width && previous.height === layout.height ? previous : { width: layout.width, height: layout.height })} accessibilityRole="button" accessibilityState={{ disabled }} accessibilityLabel={[title, heading, detail].filter(Boolean).join(". ")} disabled={disabled}
    onPress={onPress} style={({ pressed }) => [styles.overviewCard, newBooking && styles.newBookingCard, pressed && styles.pressed]}>
    {newBooking && <Svg width={size.width} height={size.height} style={StyleSheet.absoluteFill} pointerEvents="none" accessible={false}><Rect x={0.75} y={0.75} width={Math.max(0, size.width - 1.5)} height={Math.max(0, size.height - 1.5)} rx={sz(16) - 0.75} fill="none" stroke="#E0E0E0" strokeWidth={1.5} strokeDasharray="6 6" /></Svg>}
    <View style={styles.overviewTop}><View style={styles.overviewIcon}><AppIcon name={newBooking ? "plus" : icon} size={24} color={colors.label} /></View>
      <ThemedText style={styles.overviewLabel}>{title}</ThemedText>
    </View>
    <View style={styles.overviewBottom}>{heading ? <ThemedText style={styles.overviewTitle}>{heading}</ThemedText> : null}
      <ThemedText style={styles.overviewDetail}>{detail}</ThemedText>
    </View>
  </Pressable>;
}

function DiscoverCard({ title, image, onPress, onDismiss, label, hint }: { label?: string; hint?: string; title: string; image: import('react-native').ImageSourcePropType; onPress: () => void; onDismiss: () => void }) {
  return <View style={styles.discoverCard}>
    <Pressable accessibilityRole="button" accessibilityLabel={label ?? title} accessibilityHint={hint} onPress={onPress} style={({ pressed }) => [styles.discoverContent, pressed && styles.pressed]}>
      <ThemedText style={styles.discoverTitle}>{title}</ThemedText>
      <Image source={image} style={styles.discoverArtwork} resizeMode="contain" accessible={false} />
    </Pressable>
    <Pressable accessibilityRole="button" accessibilityLabel={`Dismiss ${title.toLowerCase()} suggestion`} onPress={onDismiss} style={styles.discoverDismiss}>
      <View style={styles.discoverClose}><AppIcon name="close" size={16} color={colors.ink} /></View>
    </Pressable>
  </View>;
}

export default function PatientHomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const refresh = usePullToRefresh();
  const user = useCurrentUser();
  const { setService, setChannel } = useBookingStore();
  const params = useLocalSearchParams<{ triageModal?: string }>();
  const [dismissedDiscover, setDismissedDiscover] = useState<string[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<CategoryKey>("all");
  const [showEmergencyModal, setShowEmergencyModal] = useState(false);
  const [displayFontLoaded] = useFonts({ WiseHeavy: require("../../../../assets/wise-sans-heavy.ttf") });
  const { data: apiServices, isLoading: servicesLoading, isError: servicesError, refetch: refetchServices } = useServices();
  const { data: rewards } = useRewards();
  const { data: ownProfile } = usePatientProfile(user?.id ?? "");
  const { data: consents } = useCurrentConsents();
  const { data: dependants } = useDependants();
  const { data: paymentMethods } = usePaymentMethods();
  const { data: notificationPreferences } = useNotificationPreferences();
  const protectionEnabled = useAppLockStore(s => s.requiresBiometric);
  const actionProgress = useHomeActionProgress(user?.id);
  const actionProgressHydrated = useHomeActionProgressStore(s => s.hydrated);
  const isHomeFocused = useScreenFocused();
  const setup = homeSetupActions({ user, profile: ownProfile, consents, protectionEnabled,
    hasChildren: dependants ? Boolean(dependants.length) : undefined,
    hasPaymentMethod: paymentMethods ? Boolean(paymentMethods.length) : undefined,
    notificationsConfigured: notificationPreferences ? Boolean(notificationPreferences.updatedAt) : undefined,
    progress: actionProgress,
  });
  const { data: upcomingAppointments, isLoading: appointmentsLoading, isError: appointmentsError, refetch: refetchAppointments } = useMyAppointments({ scope: "upcoming" });
  const hasAppointmentData = upcomingAppointments !== undefined;
  const initialAppointmentsLoading = appointmentsLoading && !hasAppointmentData;
  const appointmentsUnavailable = appointmentsError && !hasAppointmentData;
  const hasServiceData = Array.isArray(apiServices);
  const nextAppointment = nextVisit(upcomingAppointments);
  const appointments = (upcomingAppointments ?? []).filter(a => isUpcomingBooking(a)).sort((a, b) => +new Date(a.startTimeUtc) - +new Date(b.startTimeUtc)).slice(0, 3);
  const nextStatus = nextAppointment ? appointmentBadge(nextAppointment).label : "";
  const pointsBalance = typeof rewards?.pointsBalance === "number" ? rewards.pointsBalance : undefined;
  const { data: activeVanRequest } = useQuery({ queryKey: ["active-van-request"], queryFn: fetchActiveVanRequest, refetchInterval: useScreenPollInterval(10000) });

  useEffect(() => { if (params.triageModal === "true") setShowEmergencyModal(true); }, [params.triageModal]);
  const greeting = useMemo(() => {
    const hour = new Date().getHours();
    return hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  }, []);
  const initials = [user?.firstName, user?.lastName].filter(Boolean).map(n => n![0]).join("").slice(0, 2).toUpperCase() || "P";
  const displayedServices = useMemo(() => {
    const source: DentalService[] = Array.isArray(apiServices) ? apiServices : [];
    return selectedCategory === "all" ? source : source.filter(s => (s.category ?? "").toLowerCase() === selectedCategory);
  }, [apiServices, selectedCategory]);
  const bookService = (service: DentalService) => {
    setService(service); const channel = bookingChannelFor(service); setChannel(channel);
    router.push(firstBookingStep(channel) as never);
  };
  const openNextVisit = () => {
    if (nextAppointment) router.push({ pathname: "/(patient)/appointments/[id]", params: { id: nextAppointment.id } });
    else if (appointmentsUnavailable) { void refetchAppointments(); }
    else router.push("/(patient)/booking/service-catalog" as never);
  };

  return <View style={[styles.screen, { paddingTop: insets.top }]}><View style={styles.fixedHeader} testID="home-fixed-header"><View style={styles.topBar}>
      <Pressable hitSlop={2} accessibilityRole="button" accessibilityLabel="Profile & settings" onPress={() => router.push("/(patient)/(tabs)/profile" as never)} style={({ pressed }) => [styles.avatar, pressed && styles.pressed]}>
        <ThemedText style={styles.initials}>{initials}</ThemedText>
      </Pressable>
      <View style={styles.topActions}>
        <HomePill title={pointsBalance !== undefined ? `${pointsBalance.toLocaleString("en-GB")} pts` : "Perks"} primary onPress={() => router.push("/(patient)/perks" as never)} />
        <Pressable hitSlop={{ top: 6, bottom: 6 }} accessibilityRole="button" accessibilityLabel="Notifications" onPress={() => router.push("/(patient)/notifications" as never)} style={({ pressed }) => [styles.bell, pressed && styles.pressed]}>
          <AppIcon name="bell" size={20} color={colors.ink} />
        </Pressable>
      </View>
    </View>

    </View><ScrollView style={styles.screen} testID="patient-home"
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refresh.refreshing} onRefresh={refresh.onRefresh} />} showsVerticalScrollIndicator={false}>
    <View style={styles.intro}>
      <ThemedText accessibilityRole="header" style={styles.greeting}>{`${greeting}, ${user?.firstName || "there"}`}</ThemedText>
      <View style={styles.primaryActions}>
        <HomePill testID="home-book" title="Book a visit" primary onPress={() => router.push("/(patient)/booking/service-catalog" as never)} />
        <HomePill title="Dental van" onPress={() => router.push("/(patient)/booking/service-catalog?channel=van" as never)} />
      </View>
    </View>

    <HomeSetupActions {...setup} style={styles.setupBlock} optional={actionProgressHydrated ? setup.optional : []} ready={setup.ready && actionProgressHydrated}
      optionalViewed={actionProgress.optionalViewed} active={isHomeFocused}
      onOptionalViewed={() => { if (user) useHomeActionProgressStore.getState().openOptional(user.id); }}
      onAction={action => {
        if (action.id === "email") router.push({ pathname: "/(auth)/verify-email", params: { email: user?.email } });
        else router.push(action.destination as never);
      }} />

    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.overviewRail} style={styles.rail} decelerationRate="fast" snapToInterval={270} snapToAlignment="start">
      <OverviewCard title={!initialAppointmentsLoading && !appointmentsUnavailable && !nextAppointment ? "New booking" : "Your next visit"} icon={!initialAppointmentsLoading && !appointmentsUnavailable && !nextAppointment ? "plus" : "calendar"} newBooking={!initialAppointmentsLoading && !appointmentsUnavailable && !nextAppointment} disabled={initialAppointmentsLoading} onPress={openNextVisit}
        heading={initialAppointmentsLoading ? "Checking your visits…" : appointmentsUnavailable ? "Couldn't load visits" : nextAppointment ? ukDateLabel(new Date(nextAppointment.startTimeUtc), { day: "numeric", month: "short" }) : ""}
        detail={initialAppointmentsLoading ? "Please wait." : appointmentsUnavailable ? "Tap to try again" : nextAppointment ? `${nextStatus} · ${appointmentLocation(nextAppointment)}` : "Book a clinic, video or dental van visit."} />
      <OverviewCard title="Dental van" icon="truck" heading="Care at your door" detail="Book a visit at your address" onPress={() => router.push("/(patient)/booking/service-catalog?channel=van" as never)} />
      <OverviewCard title="Video consultation" icon="video" heading="Speak to a dentist" detail="Book a video consult" onPress={() => router.push("/(patient)/booking/service-catalog?channel=video" as never)} />
    </ScrollView>

    {activeVanRequest?.id && <View style={styles.section}>
      <SectionTitle title="Your dental van" />
      <Pressable accessibilityRole="button" accessibilityLabel="Track your dental van visit" onPress={() => router.push({ pathname: "/(patient)/van/live-track", params: { requestId: activeVanRequest.id } })} style={({ pressed }) => [styles.vanTask, pressed && styles.pressed]}>
        <View style={styles.rowIcon}><AppIcon name="truck" size={22} color={colors.ink} /></View>
        <View style={styles.rowText}><ThemedText style={styles.rowTitle}>{activeVanRequest.phase ? `Van visit: ${activeVanRequest.phase.replace(/_/g, " ")}` : "Van visit"}</ThemedText>
          {activeVanRequest.etaLabel && <ThemedText style={styles.rowSubtitle}>{activeVanRequest.etaLabel}</ThemedText>}
          <ThemedText style={styles.trackLabel}>Track live on map</ThemedText>
        </View><AppIcon name="chevronRight" size={16} color={colors.ink} />
      </Pressable>
    </View>}

    <View style={styles.section}>
      <SectionTitle title="Appointments" action="See all" onPress={() => router.push("/(patient)/(tabs)/appointments" as never)} />
      {appointmentsError && hasAppointmentData && <RefreshWarning title="We couldn’t refresh your appointments. Showing the last update." onRetry={() => { void refetchAppointments(); }} />}
      {initialAppointmentsLoading ? <View style={styles.loading}><Skeleton height={20} width="70%" /><Skeleton height={16} width="45%" /></View>
        : appointmentsUnavailable ? <ErrorState compact message="We couldn't load your appointments. Please try again." onRetry={() => { void refetchAppointments(); }} />
        : appointments.length ? appointments.map(appointment => <HomeRow key={appointment.id} icon={appointment.channel === "video" ? "video" : appointment.channel === "van" ? "truck" : "calendar"}
          title={appointment.service.name} subtitle={`${ukDateLabel(new Date(appointment.startTimeUtc), { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })} · ${appointmentLocation(appointment)}`}
          onPress={() => router.push({ pathname: "/(patient)/appointments/[id]", params: { id: appointment.id } })} />)
        : <HomeRow icon="plus" title="Plan your next visit" subtitle="Clinic, video or dental van" onPress={() => router.push("/(patient)/booking/service-catalog" as never)} />}
    </View>

    <View style={styles.section}>
      <SectionTitle title="Care that comes to you" />
      <Pressable accessibilityRole="button" accessibilityLabel="Book a dental van visit at your address" onPress={() => router.push("/(patient)/booking/service-catalog?channel=van" as never)} style={({ pressed }) => [styles.feature, pressed && styles.pressed]}>
        <ThemedText style={[styles.featureTitle, displayFontLoaded && styles.displayFace]}>CARE AT{"\n"}YOUR DOOR</ThemedText>
        <ThemedText style={styles.featureCopy}>Book a dental van visit at your address.</ThemedText>
        <Image source={require("../../../../assets/welcome-van.webp")} style={styles.featureArtwork} resizeMode="contain" accessible={false} />
        <View style={styles.featureArrow}><AppIcon name="arrowRight" size={24} color={colors.ink} /></View>
      </Pressable>
    </View>

    <View style={styles.section}>
      <SectionTitle title="Treatments" action="Browse all" onPress={() => router.push("/(patient)/booking/service-catalog" as never)} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categories} style={styles.categoryRail}>
        {CATEGORIES.map(category => <Pressable hitSlop={{ top: 6, bottom: 6 }} key={category.key} accessibilityRole="button" accessibilityLabel={category.label} accessibilityState={{ selected: selectedCategory === category.key }}
          onPress={() => { safeHaptics.impactAsync("light").catch(() => {}); setSelectedCategory(category.key); }} style={({ pressed }) => [styles.pill, selectedCategory === category.key && styles.primaryPill, pressed && styles.pressed]}>
          <ThemedText style={styles.pillLabel}>{category.label}</ThemedText>
        </Pressable>)}
      </ScrollView>
      {servicesError && hasServiceData && <RefreshWarning title="We couldn’t refresh treatments. Showing the last update." onRetry={() => { void refetchServices(); }} />}
      {servicesLoading && !hasServiceData ? <View style={styles.loading}><Skeleton height={20} width="65%" /><Skeleton height={16} width="40%" /></View>
        : servicesError && !hasServiceData ? <ErrorState compact message="We couldn't load our services. Please try again." onRetry={() => { void refetchServices(); }} />
        : displayedServices.length ? displayedServices.slice(0, 3).map(service => <HomeRow key={service.id} icon="stethoscope" title={service.name}
          subtitle={[typeof service.pricePence === "number" ? formatGbp(service.pricePence) : null, typeof service.durationMinutes === "number" ? `${service.durationMinutes} min` : null].filter(Boolean).join(" · ")}
          onPress={() => bookService(service)} />)
        : <HomeRow icon="search" title="Explore available treatments" subtitle="Find a service in the booking catalogue" onPress={() => router.push("/(patient)/booking/service-catalog" as never)} />}
    </View>

    {dismissedDiscover.length < 6 && <View style={styles.section}>
      <SectionTitle title="Do more with Pav Dental" />
      <ScrollView testID="home-discover" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.discoverRail} style={styles.discoverScroll} decelerationRate="fast" snapToInterval={220}>
        {!dismissedDiscover.includes("chart") && <DiscoverCard onDismiss={() => setDismissedDiscover(previous => [...previous, "chart"])} title="Your dental chart" label="View 3D Clean Progress Chart" image={require("../../../../assets/home-dental-chart.webp")} onPress={() => router.push("/(patient)/records/odontogram" as never)} />}
        {!dismissedDiscover.includes("family") && <DiscoverCard onDismiss={() => setDismissedDiscover(previous => [...previous, "family"])} title="Care for your family" image={require("../../../../assets/home-family-care.webp")} onPress={() => router.push("/(patient)/(tabs)/profile/dependants" as never)} />}
        {!dismissedDiscover.includes("records") && <DiscoverCard onDismiss={() => setDismissedDiscover(previous => [...previous, "records"])} title="Your dental records" hint="Documents, prescriptions and treatment plans" image={require("../../../../assets/home-dental-records.webp")} onPress={() => router.push("/(patient)/(tabs)/records" as never)} />}
        {!dismissedDiscover.includes("urgent") && <DiscoverCard onDismiss={() => setDismissedDiscover(previous => [...previous, "urgent"])} title="Urgent dental help" label="Emergency dental triage" hint="Severe pain or acute swelling? Answer a few questions to see where to get help and find urgent appointments." image={require("../../../../assets/home-urgent-help.webp")} onPress={() => { safeHaptics.impactAsync("medium").catch(() => {}); setShowEmergencyModal(true); }} />}
        {!dismissedDiscover.includes("contact") && <DiscoverCard onDismiss={() => setDismissedDiscover(previous => [...previous, "contact"])} title="Help and contact" image={require("../../../../assets/home-contact.webp")} onPress={() => router.push("/(patient)/help" as never)} />}
        {!dismissedDiscover.includes("van") && <DiscoverCard onDismiss={() => setDismissedDiscover(previous => [...previous, "van"])} title="Dental van visits" image={require("../../../../assets/home-dental-van.webp")} onPress={() => router.push("/(patient)/booking/service-catalog?channel=van" as never)} />}
      </ScrollView>
    </View>}
    <EmergencyTriageModal visible={showEmergencyModal} onClose={() => setShowEmergencyModal(false)} />
  </ScrollView></View>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { paddingBottom: 32 }, pressed: { opacity: 0.7 },
  fixedHeader: { paddingTop: 8, paddingBottom: 8, backgroundColor: colors.background, zIndex: 1 },
  topBar: { paddingVertical: 6, marginVertical: -6, paddingHorizontal: spacing.gutter, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  topActions: { paddingVertical: 6, marginVertical: -6, flexDirection: "row", alignItems: "center", gap: 8 },
  avatar: { width: 40, height: 40, borderRadius: 20, borderWidth: 1, borderColor: "#D6D6D3", alignItems: "center", justifyContent: "center" },
  initials: { fontSize: 18, lineHeight: 24, fontWeight: "600", color: colors.secondaryLabel },
  bell: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.inkSubtle, alignItems: "center", justifyContent: "center" },
  intro: { marginTop: 12, paddingHorizontal: spacing.gutter, gap: 16 },
  greeting: { fontSize: 32, lineHeight: 38, letterSpacing: -0.8, fontWeight: "600", color: colors.label },
  primaryActions: { paddingVertical: 6, marginVertical: -6, flexDirection: "row", flexWrap: "wrap", gap: 8 },
  pill: { minHeight: 32, borderRadius: 24, paddingVertical: 6, paddingHorizontal: 14, backgroundColor: "#EEEEED", alignItems: "center", justifyContent: "center" },
  primaryPill: { backgroundColor: colors.accent }, pillLabel: { fontSize: 14, lineHeight: 20, fontWeight: "600", color: colors.ink },
  setupBlock: { marginTop: 24 },
  rail: { flexGrow: 0, marginTop: 24 }, overviewRail: { paddingHorizontal: spacing.gutter, gap: 12 },
  overviewCard: { width: 258, minHeight: 208, padding: 16, borderRadius: 16, backgroundColor: "#EBEDE8", justifyContent: "space-between", gap: 28 },
  newBookingCard: { backgroundColor: colors.background },
  overviewTop: { flexDirection: "row", alignItems: "center", gap: 8 },
  overviewIcon: { width: 48, height: 48, borderRadius: 24, borderWidth: 1, borderColor: "#D6D6D3", backgroundColor: colors.background, alignItems: "center", justifyContent: "center" },
  overviewLabel: { flex: 1, fontSize: 18, lineHeight: 24, fontWeight: "600" },
  overviewBottom: { gap: 6 }, overviewTitle: { fontSize: 24, lineHeight: 29, letterSpacing: -0.4, fontWeight: "600" },
  overviewDetail: { fontSize: 14, lineHeight: 20, color: colors.secondaryLabel },
  section: { marginTop: 32, marginHorizontal: spacing.gutter },
  sectionHeading: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, marginBottom: 20 },
  sectionTitle: { fontSize: 22, lineHeight: 28, fontWeight: "600", letterSpacing: -0.3 },
  sectionLink: { fontSize: 14, lineHeight: 20, fontWeight: "600", textDecorationLine: "underline", color: colors.ink },
  row: { minHeight: 76, paddingVertical: 14, flexDirection: "row", alignItems: "center", gap: 16 },
  rowIcon: { width: 48, height: 48, borderRadius: 24, borderWidth: 1, borderColor: "#D6D6D3", backgroundColor: colors.background, alignItems: "center", justifyContent: "center" },
  rowText: { flex: 1, gap: 4 }, rowTitle: { fontSize: 16, lineHeight: 22, fontWeight: "600" }, rowSubtitle: { fontSize: 14, lineHeight: 20, color: colors.secondaryLabel },
  refreshWarning: { paddingTop: 4, gap: 4 }, retryTarget: { alignSelf: "flex-start", minHeight: 44, justifyContent: "center" },
  loading: { gap: 10, paddingVertical: 20 },
  vanTask: { padding: 16, borderRadius: 16, backgroundColor: "#EBEDE8", flexDirection: "row", alignItems: "center", gap: 16 },
  trackLabel: { alignSelf: "flex-start", marginTop: 4, fontSize: 14, lineHeight: 20, fontWeight: "600", color: colors.ink, textDecorationLine: "underline" },
  feature: { minHeight: 364, borderRadius: 24, overflow: "hidden", padding: 20, backgroundColor: colors.ink },
  discoverScroll: { marginHorizontal: -spacing.gutter, flexGrow: 0 },
  discoverRail: { paddingHorizontal: spacing.gutter, gap: 12 },
  discoverCard: { width: 208, height: 232, borderRadius: 16, backgroundColor: '#FFEB69', overflow: 'hidden' },
  discoverContent: { flex: 1, padding: 16 },
  discoverDismiss: { position: "absolute", right: 0, top: 0, width: 44, height: 44, paddingLeft: 4, paddingBottom: 4, alignItems: "center", justifyContent: "center" },
  discoverClose: { width: 24, height: 24, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: "#F1DC5C" },
  discoverTitle: { fontSize: 20, lineHeight: 24, fontWeight: '600', color: colors.label, maxWidth: 140 },
  discoverArtwork: { width: 180, height: 150, alignSelf: 'center', marginTop: 'auto' },
  displayFace: { fontFamily: "WiseHeavy", fontWeight: "normal" },
  featureTitle: { fontSize: 36, lineHeight: 35, fontWeight: "700", color: colors.accent, maxWidth: 300 },
  featureCopy: { fontSize: 15, lineHeight: 21, color: colors.onInk, maxWidth: 265, marginTop: 12 },
  featureArtwork: { width: 220, height: 220, alignSelf: "center", marginTop: 6 },
  featureArrow: { position: "absolute", right: 16, bottom: 16, width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: colors.accent },
  categoryRail: { flexGrow: 0, marginHorizontal: -16, marginTop: -6, marginBottom: -2 }, categories: { paddingHorizontal: 16, gap: 8, paddingVertical: 6 },
});
