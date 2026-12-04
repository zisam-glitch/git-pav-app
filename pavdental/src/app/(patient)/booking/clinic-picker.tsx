import { View, StyleSheet, ScrollView } from "react-native";
import { useRouter } from "expo-router";
import { ThemedText, EmptyState, ErrorState, Skeleton, FlowHeader, ListRow, IconTile } from "@/components";
import { colors, spacing } from "@/theme";
import { useClinics } from "@/features/hooks/use-dental-api";
import { useShallow } from "zustand/react/shallow";
import { useBookingStore } from "@/features/booking/booking-store";
import { ClinicLocation } from "@/features/booking/booking-types";
import { formatOpeningHours } from "@/features/booking/uk-time";
import { useIsOnline } from "@/lib/network";
import { resolveQueryState } from "@/lib/query-state-resolver";

export default function ClinicPickerScreen() {
  const router = useRouter();
  const { setClinic, service } = useBookingStore(
    useShallow((s) => ({ setClinic: s.setClinic, service: s.service })),
  );
  const { data: apiClinics, isLoading, isError, refetch } = useClinics();

  const isOnline = useIsOnline();
  const clinics: ClinicLocation[] = (apiClinics ?? []) as ClinicLocation[];
  // Offline, the query is paused (no error, no data): that is a failure, not "no clinics".
  const view = resolveQueryState({ isOnline, isLoading, isError, data: apiClinics });

  const handleSelectClinic = (clinic: ClinicLocation) => {
    setClinic(clinic);
    router.push("/(patient)/booking/clinician-picker" as any);
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.topNav}>
        <FlowHeader step={{ current: 2, total: 5 }} />
      </View>

      <View style={styles.header}>
        <ThemedText variant="largeTitle" style={styles.title}>
          {service ? `Where for your\n${service.name}?` : "Select a clinic"}
        </ThemedText>
        <ThemedText style={styles.sub}>
          Choose where you would like to be seen.
        </ThemedText>
      </View>

      {view === "loading" ? (
        <View style={styles.skeletonList}>
          <Skeleton height={96} borderRadius={20} />
          <Skeleton height={96} borderRadius={20} />
        </View>
      ) : view === "error" || view === "offline" ? (
        <ErrorState
          message={
            view === "offline"
              ? "You appear to be offline. Check your connection and try again."
              : "Could not load clinics. Please try again."
          }
          onRetry={() => refetch()}
        />
      ) : view === "empty" ? (
        <EmptyState
          illustration="notFound"
          heading="No clinics available"
          body="Practice locations will appear here once configured."
          icon="mapPin"
        />
      ) : (
        <View style={styles.clinicList}>
          {/* Wise "Add a recipient": roomy multi-line rows split by full-width hairlines */}
          {clinics.map((clinic, i) => (
            <ListRow
              key={clinic.id}
              inset="flush"
              style={[styles.clinicRow, i < clinics.length - 1 && styles.clinicRowDivider]}
              title={clinic.name}
              subtitle={`${clinic.address}, ${clinic.postcode}\n${clinic.openingHours ? formatOpeningHours(clinic.openingHours) : clinic.operatingHours}`}
              left={<IconTile icon="mapPin" />}
              chevron
              onPress={() => handleSelectClinic(clinic)}
            />
          ))}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  clinicList: {
    gap: 0,
  },
  skeletonList: {
    gap: spacing.xs,
  },
  clinicRow: {
    paddingVertical: spacing.lg,
  },
  clinicRowDivider: {
    borderBottomColor: colors.separator,
    borderBottomWidth: StyleSheet.hairlineWidth,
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
  header: {
    gap: spacing.xxs,
    marginBottom: spacing.xs,
  },
  sub: {
    color: colors.secondaryLabel,
    fontSize: 16,
    lineHeight: 24,
  },
  title: {
    color: colors.label,
    fontSize: 32,
    letterSpacing: -0.8,
    lineHeight: 38,
  },
  topNav: {
    marginBottom: spacing.xs,
  },
});
