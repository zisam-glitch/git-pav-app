import { useCurrentUser } from "@/features/auth/auth-store";
import { usePatientProfile } from "@/features/hooks/use-dental-api";
import { describeMissing, missingProfileParts } from "@/features/onboarding/profile-completion";
import { bookingStep } from "@/features/booking/booking-steps";
import { useState, useMemo } from "react";
import { View, StyleSheet, ScrollView, Pressable, Alert } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { safeHaptics } from "@/lib/haptics";
import {
  ThemedText,
  Input,
  AppIcon,
  type AppIconName,
  FlowHeader,
  IconTile,
  ListRow,
  QueryState,
} from "@/components";
import { colors, spacing, radius, controlMetrics } from "@/theme";
import { useServices } from "@/features/hooks/use-dental-api";
import { useBookingStore } from "@/features/booking/booking-store";
import { DentalService } from "@/features/booking/booking-types";
import { formatGbp } from "@/lib/money";
import { bookingChannelFor, channelParam, firstBookingStep } from "@/features/booking/start-booking";
import { toLabel } from "@/lib/text";

type CategoryFilter =
  | "all"
  | "checkup"
  | "hygiene"
  | "emergency"
  | "restorative"
  | "cosmetic";

const CATEGORIES: { label: string; value: CategoryFilter }[] = [
  { label: "All", value: "all" },
  { label: "Checkup", value: "checkup" },
  { label: "Hygiene", value: "hygiene" },
  { label: "Surgery", value: "restorative" },
  { label: "Cosmetic", value: "cosmetic" },
  { label: "Emergency", value: "emergency" },
];


export default function ServiceCatalogScreen() {
  const router = useRouter();
  const setService = useBookingStore((s) => s.setService);
  const setChannel = useBookingStore((s) => s.setChannel);
  // ?channel=video lists only the services that can be booked as a video consult.
  const params = useLocalSearchParams<{ channel?: string }>();
  const onlyChannel = channelParam(params.channel);
  const [selectedCategory, setSelectedCategory] = useState<CategoryFilter>("all");
  const [search, setSearch] = useState("");

  const { data: apiServices, isLoading, isError, refetch } = useServices();
  const services = useMemo(
    () => ((apiServices as DentalService[] | undefined) ?? []),
    [apiServices]
  );

  const filteredServices = useMemo(() => {
    const q = search.trim().toLowerCase();
    return services.filter((srv) => {
      if (onlyChannel && !(srv.supportedChannels ?? []).includes(onlyChannel)) return false;
      const matchesCat =
        selectedCategory === "all" ||
        (srv.category || "").toLowerCase() === selectedCategory;
      const matchesQuery =
        !q ||
        srv.name.toLowerCase().includes(q) ||
        (srv.description || "").toLowerCase().includes(q) ||
        (srv.category || "").toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    });
  }, [services, selectedCategory, search, onlyChannel]);

  const user = useCurrentUser();
  const { data: profile } = usePatientProfile(user?.id ?? "");

  const handleSelectService = (service: DentalService) => {
    // Onboarding can be skipped; before a first booking, offer to finish it.
    const missing = missingProfileParts(profile);
    if (missing.length > 0) {
      Alert.alert(
        "Finish your profile first",
        `Your dentist needs your ${describeMissing(missing)} before your visit. It takes about two minutes.`,
        [
          { text: "Not now", style: "cancel" },
          { text: "Finish profile", onPress: () => router.push("/onboarding/profile" as never) },
        ]
      );
      return;
    }
    // The server owns the deposit: no guessing a percentage here.
    setService(service);
    const channel = bookingChannelFor(service, onlyChannel);
    setChannel(channel);
    router.push(firstBookingStep(channel) as never);
  };

  return (
    <View style={styles.container}>
      <View style={styles.topNav}>
        <FlowHeader step={bookingStep(onlyChannel, "treatment")} />
      </View>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <ThemedText variant="largeTitle" accessibilityRole="header" style={styles.title}>
          {onlyChannel === "video"
            ? "Book a video consult"
            : onlyChannel === "van"
              ? "Book a dental van visit"
              : "Choose a treatment"}
        </ThemedText>

        <Input
          placeholder="Search treatments"
          accessibilityLabel="Search treatments"
          value={search}
          onChangeText={setSearch}
          returnKeyType="search"
          // Wise "Choose a currency": round search pill, magnifier leading
          fieldStyle={styles.searchField}
          leftSlot={<AppIcon name="search" size={20} color={colors.label} />}
        />

        {/* Filter pills (Wise: neutral pills, bright green when selected) */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.hScroll}
          contentContainerStyle={styles.categoryScroll}
        >
          {CATEGORIES.map((cat) => {
            const isActive = selectedCategory === cat.value;
            return (
              <Pressable accessibilityLabel={cat.label}
                key={cat.value}
                accessibilityRole="button"
                accessibilityState={{ selected: isActive }}
                hitSlop={{ top: 4, bottom: 4 }}
                onPress={() => {
                  safeHaptics.impactAsync("light").catch(() => {});
                  setSelectedCategory(cat.value);
                }}
                style={[styles.categoryPill, isActive ? styles.categoryPillActive : styles.categoryPillInactive]}
              >
                <ThemedText variant="footnote" style={[styles.categoryText, isActive && styles.categoryTextActive]}>
                  {cat.label}
                </ThemedText>
              </Pressable>
            );
          })}
        </ScrollView>

        <QueryState
          isLoading={isLoading}
          isError={isError}
          data={apiServices === undefined ? undefined : filteredServices}
          onRetry={() => refetch()}
          errorMessage="We couldn't load treatments. Check your connection and try again."
          emptyIllustration="notFound"
          emptyHeading="No matching services"
          emptyBody="Try clearing your search or choosing another treatment category."
          emptyIcon="search"
        >
          {(list) => (
            <View>
              {/* Wise grey section label over a hairline ("Suggested currencies") */}
              <View style={styles.sectionHead}>
                <ThemedText variant="overline">
                  {selectedCategory === "all" ? "All treatments" : CATEGORIES.find((c) => c.value === selectedCategory)?.label}
                </ThemedText>
              </View>
              {list.map((srv) => (
                <ListRow
                  key={srv.id}
                  title={srv.name}
                  subtitle={[
                    toLabel(srv.category || "clinical"),
                    formatGbp(srv.pricePence || 0),
                    srv.durationMinutes ? `${srv.durationMinutes} min` : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                  left={<IconTile icon={CATEGORY_ICON[srv.category ?? ""] ?? "tooth"} />}
                  chevron
                  style={styles.row}
                  accessibilityHint="Choose this treatment"
                  onPress={() => handleSelectService(srv)}
                />
              ))}
            </View>
          )}
        </QueryState>

        <View style={styles.divider} />
        <ListRow
          title="Questions about a treatment?"
          subtitle="Message the practice team"
          left={<IconTile icon="message" />}
          chevron
          style={styles.row}
          onPress={() => router.push("/(patient)/(tabs)/messages" as never)}
        />
      </ScrollView>
    </View>
  );
}

const CATEGORY_ICON: Record<string, AppIconName> = {
  checkup: "clipboard",
  hygiene: "sparkle",
  restorative: "activity",
  cosmetic: "smile",
  emergency: "alert",
};

const styles = StyleSheet.create({
  // Horizontal chip rows must not stretch to fill the column (web)
  hScroll: {
    flexGrow: 0,
  },
  categoryPill: {
    alignItems: "center",
    borderRadius: radius.full,
    flexDirection: "row",
    gap: 6,
    minHeight: 36,
    paddingHorizontal: spacing.md,
  },
  categoryPillActive: {
    backgroundColor: colors.accent,
  },
  categoryPillInactive: {
    backgroundColor: colors.inkSubtle,
  },
  categoryScroll: {
    alignItems: "center",
    gap: spacing.xs,
  },
  categoryText: {
    color: colors.label,
    fontWeight: "600",
  },
  categoryTextActive: {
    color: colors.onAccent,
  },
  container: {
    backgroundColor: colors.background,
    flex: 1,
  },
  divider: {
    backgroundColor: colors.separator,
    height: StyleSheet.hairlineWidth,
  },
  searchField: {
    backgroundColor: colors.inkSubtle,
    borderColor: colors.inkSubtle,
    borderRadius: controlMetrics.field.searchRadius,
  },
  sectionHead: {
    borderBottomColor: colors.separator,
    borderBottomWidth: StyleSheet.hairlineWidth,
    marginBottom: spacing.xxs,
    paddingBottom: spacing.xs,
    paddingTop: spacing.xs,
  },
  title: {
    fontSize: 32,
    letterSpacing: -0.8,
    lineHeight: 38,
  },
  content: {
    gap: spacing.md,
    paddingHorizontal: spacing.gutter,
    paddingBottom: spacing.xxl,
  },
  row: {
    paddingHorizontal: 0,
  },
  topNav: {
    paddingHorizontal: spacing.gutter,
  },
});
