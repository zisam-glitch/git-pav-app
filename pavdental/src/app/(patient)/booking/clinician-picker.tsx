import { bookingStep } from "@/features/booking/booking-steps";
import { View, StyleSheet, ScrollView, Pressable, Image } from "react-native";
import { useRouter } from "expo-router";
import { ThemedText, Badge, AppIcon, FlowHeader, QueryState } from "@/components";
import { colors, spacing } from "@/theme";
import { useBookingStore } from "@/features/booking/booking-store";
import { Clinician } from "@/features/booking/booking-types";
import { useClinicians } from "@/features/hooks/use-dental-api";

// Wise list rows (Mobbin d0cc9388): a 48pt outlined circle, the name, the role,
// and a separate 44pt "View profile" link, so choosing and reading about a
// practitioner are two clear targets.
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
        <AppIcon name="chevronRight" size={16} color={colors.tertiaryLabel} />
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
            {list.map((doc) => (
              <View key={doc.id} style={styles.docBlock}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={doc.fullName}
                  onPress={() => handleSelectClinician(doc)}
                  style={({ pressed }) => [styles.row, { opacity: pressed ? 0.7 : 1 }]}
                >
                  {doc.photoUrl ? (
                    <Image source={{ uri: doc.photoUrl }} style={styles.circle} accessibilityIgnoresInvertColors />
                  ) : (
                    <View style={styles.circle}>
                      <ThemedText style={styles.avatarText}>
                        {doc.fullName.replace(/^Dr\.?\s+/i, "").charAt(0) || "D"}
                      </ThemedText>
                    </View>
                  )}
                  <View style={styles.info}>
                    <ThemedText style={styles.name}>{doc.fullName}</ThemedText>
                    <ThemedText style={styles.muted}>
                      {doc.roleTitle} · GDC {doc.gdcNumber}
                    </ThemedText>
                    {doc.bio ? (
                      <ThemedText style={styles.muted} numberOfLines={2}>
                        {doc.bio}
                      </ThemedText>
                    ) : null}
                    {(doc.specialisms || []).length > 0 ? (
                      <View style={styles.specialismsRow}>
                        {(doc.specialisms || []).map((spec) => (
                          <Badge key={spec} label={spec} variant="default" />
                        ))}
                      </View>
                    ) : null}
                  </View>
                  <AppIcon name="chevronRight" size={16} color={colors.tertiaryLabel} />
                </Pressable>
                <Pressable
                  accessibilityRole="link"
                  accessibilityLabel={`View full profile for ${doc.fullName}`}
                  onPress={() =>
                    router.push({
                      pathname: "/(patient)/booking/provider-profile" as never,
                      params: { id: doc.id },
                    })
                  }
                  style={styles.profileLink}
                >
                  <ThemedText style={styles.profileLinkText}>View profile</ThemedText>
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
    borderColor: "#D6D6D3",
    borderRadius: 24,
    borderWidth: 1,
    height: 48,
    justifyContent: "center",
    width: 48,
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
  docBlock: { marginTop: spacing.xs },
  header: {
    gap: spacing.xxs,
    marginBottom: spacing.xs,
  },
  info: { flex: 1, gap: 2 },
  muted: { color: colors.secondaryLabel, fontSize: 14, lineHeight: 20 },
  name: { color: colors.label, fontSize: 16, lineHeight: 22, fontWeight: "600" },
  profileLink: { alignSelf: "flex-start", justifyContent: "center", minHeight: 44, paddingLeft: 64 },
  profileLinkText: { color: colors.ink, fontSize: 14, lineHeight: 20, fontWeight: "600", textDecorationLine: "underline" },
  row: { alignItems: "flex-start", flexDirection: "row", gap: 16, minHeight: 64, paddingVertical: spacing.xs },
  specialismsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.xxs,
    marginTop: spacing.xxs,
  },
  sub: { color: colors.secondaryLabel, fontSize: 16, lineHeight: 24 },
  title: { color: colors.label, fontSize: 32, lineHeight: 38, letterSpacing: -0.8, fontWeight: "600" },
  topNav: {
    marginBottom: spacing.xs,
  },
});
