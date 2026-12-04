import { bookingStep } from "@/features/booking/booking-steps";
import { View, StyleSheet, ScrollView, Pressable, Image } from "react-native";
import { useRouter } from "expo-router";
import { ThemedText, AppIcon, FlowHeader, QueryState } from "@/components";
import { colors, spacing, radius, sizes } from "@/theme";
import { useBookingStore } from "@/features/booking/booking-store";
import { Clinician } from "@/features/booking/booking-types";
import { useClinicians } from "@/features/hooks/use-dental-api";

// Wise "Who are you sending to?" (Mobbin 6c240875): a 48pt outlined circle, the
// name, the role, and a trailing light-green "Profile" pill (Wise "Change"), so
// choosing and reading about a practitioner are two clear targets.
export default function ClinicianPickerScreen() {
  const router = useRouter();
  const setClinician = useBookingStore((s) => s.setClinician);
  const channel = useBookingStore((s) => s.channel);

  const { data: apiClinicians, isLoading, isError, refetch } = useClinicians(channel ?? undefined);
  const clinicians: Clinician[] = apiClinicians ?? [];

  const handleSelectClinician = (clinician: Clinician | null) => {
    setClinician(clinician);
    router.push("/(patient)/booking/slot-picker" as any);
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.topNav}>
        <FlowHeader step={bookingStep(channel, "dentist")} />
      </View>

      <View style={styles.header}>
        <ThemedText accessibilityRole="header" style={styles.title}>
          Select a practitioner
        </ThemedText>
        <ThemedText style={styles.sub}>
          Or choose 'First Available' for the earliest appointment slot.
        </ThemedText>
      </View>

      {/* First Available Option */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Any available clinician"
        onPress={() => handleSelectClinician(null)}
        style={({ pressed }) => [styles.row, { opacity: pressed ? 0.7 : 1 }]}
      >
        <View style={styles.circle}>
          <AppIcon name="zap" size={24} color={colors.ink} />
        </View>
        <View style={styles.info}>
          <ThemedText style={styles.name}>Any practitioner (first available)</ThemedText>
          <ThemedText style={styles.muted}>Recommended for urgent care or fastest booking dates.</ThemedText>
        </View>
        <AppIcon name="chevronRight" size={20} color={colors.label} />
      </Pressable>

      {/* Clinicians List */}
      <QueryState
        isLoading={isLoading}
        isError={isError}
        // Everyone is listed; the time picker then offers only the times they
        // work at the chosen clinic (slots come from each clinician's rota).
        data={apiClinicians === undefined ? undefined : clinicians}
        onRetry={() => refetch()}
        errorMessage="We couldn't load the clinicians. You can still choose Any Practitioner above, or try again."
        emptyHeading="No specific clinicians listed"
        emptyBody="Choose 'Any Practitioner (First Available)' above to see open slots."
        emptyIcon="profile"
      >
        {(list) => (
          <View>
            {/* Wise "Who are you sending to?": grey label over a hairline, then the people */}
            <View style={styles.sectionHead}>
              <ThemedText variant="overline">Practitioners</ThemedText>
            </View>
            {list.map((doc) => (
              <View key={doc.id} style={styles.docBlock}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={doc.fullName}
                  onPress={() => handleSelectClinician(doc)}
                  style={({ pressed }) => [styles.row, styles.docRow, { opacity: pressed ? 0.7 : 1 }]}
                >
                  {doc.photoUrl ? (
                    <Image source={{ uri: doc.photoUrl }} style={styles.circle} accessibilityIgnoresInvertColors />
                  ) : (
                    <View style={styles.circle}>
                      <ThemedText style={styles.avatarText}>
                        {twoInitials(doc.fullName)}
                      </ThemedText>
                    </View>
                  )}
                  <View style={styles.info}>
                    <ThemedText style={styles.name}>{doc.fullName}</ThemedText>
                    <ThemedText style={styles.muted}>
                      {doc.roleTitle} · GDC {doc.gdcNumber}
                    </ThemedText>
                    {/* One line of interests, as Wise keeps choice rows to two or three lines */}
                    {(doc.specialisms || []).length > 0 ? (
                      <ThemedText style={styles.muted} numberOfLines={1}>{(doc.specialisms || []).join(" · ")}</ThemedText>
                    ) : doc.bio ? (
                      <ThemedText style={styles.muted} numberOfLines={1}>
                        {doc.bio}
                      </ThemedText>
                    ) : null}
                  </View>
                </Pressable>
                {/* Wise trailing light-green pill ("Change"): its own 44pt target beside the row */}
                <Pressable
                  accessibilityRole="link"
                  accessibilityLabel={`View full profile for ${doc.fullName}`}
                  hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
                  onPress={() =>
                    router.push({
                      pathname: "/(patient)/booking/provider-profile" as never,
                      params: { id: doc.id },
                    })
                  }
                  style={({ pressed }) => [styles.profileLink, { opacity: pressed ? 0.7 : 1 }]}
                >
                  <ThemedText style={styles.profileLinkText}>Profile</ThemedText>
                </Pressable>
              </View>
            ))}
          </View>
        )}
      </QueryState>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  avatarText: { fontSize: 18, lineHeight: 24, fontWeight: "600", color: colors.ink },
  circle: {
    alignItems: "center",
    borderColor: colors.separator,
    borderRadius: radius.full,
    borderWidth: 1,
    height: sizes.iconTile,
    justifyContent: "center",
    width: sizes.iconTile,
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
  docBlock: { alignItems: "center", flexDirection: "row", gap: spacing.sm },
  docRow: { flex: 1 },
  header: {
    gap: spacing.xs,
    marginBottom: spacing.xs,
  },
  info: { flex: 1, gap: 2 },
  muted: { color: colors.secondaryLabel, fontSize: 14, lineHeight: 20 },
  name: { color: colors.label, fontSize: 16, lineHeight: 24, fontWeight: "600" },
  // Wise "Change" pill: light green fill, forest-green semibold label
  profileLink: {
    alignItems: "center",
    backgroundColor: colors.accentSubtle,
    borderRadius: radius.full,
    justifyContent: "center",
    minHeight: sizes.buttonSmall,
    paddingHorizontal: spacing.sm,
  },
  profileLinkText: { color: colors.ink, fontSize: 14, lineHeight: 20, fontWeight: "600" },
  sectionHead: {
    borderBottomColor: colors.separator,
    borderBottomWidth: StyleSheet.hairlineWidth,
    marginBottom: spacing.xxs,
    paddingBottom: spacing.xs,
    paddingTop: spacing.md,
  },
  // Wise choice row: 72pt minimum, circle and chevron centred on the text
  row: { alignItems: "center", flexDirection: "row", gap: spacing.md, minHeight: sizes.row, paddingVertical: spacing.sm },
  sub: { color: colors.secondaryLabel, fontSize: 16, lineHeight: 24 },
  title: { color: colors.label, fontSize: 32, lineHeight: 38, letterSpacing: -0.8, fontWeight: "600" },
  topNav: {
    marginBottom: spacing.xs,
  },
});

/** Wise shows two letters in the circle: the first letters of the first two words ("Dr Example" -> "DE"). */
function twoInitials(fullName: string): string {
  const letters = fullName.replace(/\./g, "").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w.charAt(0).toUpperCase());
  return letters.join("") || "D";
}
