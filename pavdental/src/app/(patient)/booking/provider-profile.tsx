import { View, StyleSheet, ScrollView, Image } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ThemedText, Button, ChipPill, FlowHeader, FormLoadError, FormLoading, ListRow, IconTile, bottomSpace } from "@/components";
import { colors, spacing } from "@/theme";
import { useClinicians } from "@/features/hooks/use-dental-api";
import { useBookingStore } from "@/features/booking/booking-store";
import { Clinician } from "@/features/booking/booking-types";

// ─── Clinician profile ────────────────────────────────────────────────────────
// Photo, role, GDC number, bio and specialisms, all edited by staff on the
// dashboard's Dentist profiles page. No star rating or reviews: the practice
// doesn't collect them (D-04). Reached from the clinician picker; "Book
// with…" hands the clinician to the draft.

export default function ProviderProfileScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const setClinician = useBookingStore((s) => s.setClinician);

  const { data: apiClinicians, isLoading, isError, refetch } = useClinicians();
  const clinicians = (apiClinicians ?? []) as Clinician[];
  const clinician = (id ? clinicians.find((c) => c.id === id) : clinicians[0]) ?? null;

  // Every state keeps the back circle, so no screen is a dead end.
  const frame = (body: React.ReactNode, footer?: React.ReactNode) => (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.headerWrap}>
        <FlowHeader insetHandled />
      </View>
      {body}
      {footer}
    </View>
  );

  if (isLoading) {
    return frame(<View style={styles.stateWrap}><FormLoading label="Loading the practitioner" /></View>);
  }
  // A failed load is not "unavailable": the practitioner is probably still there.
  if (isError && !apiClinicians) {
    return frame(
      <View style={styles.stateWrap}>
        <FormLoadError message="We couldn't load this practitioner. Check your connection and try again." onRetry={() => refetch()} />
      </View>
    );
  }
  if (!clinician) {
    return frame(
      <View style={styles.stateWrap}>
        <ThemedText style={styles.muted}>Practitioner details are unavailable right now.</ThemedText>
      </View>
    );
  }

  const shortName = clinician.fullName.replace(/^Dr\.?\s+/i, "");

  const handleBook = () => {
    setClinician(clinician);
    router.push("/(patient)/booking/slot-picker");
  };

  return frame(
    <ScrollView contentContainerStyle={styles.content}>
      {/* Identity (Alan doctor page): avatar on its own line, then a large left name */}
      <View style={styles.identity}>
        {clinician.photoUrl ? (
          <Image
            source={{ uri: clinician.photoUrl }}
            style={styles.avatar}
            accessibilityLabel={`Photo of ${clinician.fullName}`}
          />
        ) : (
          <View style={styles.avatar}>
            <ThemedText style={styles.avatarText}>{(clinician?.fullName ?? shortName).replace(/\./g, "").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w.charAt(0).toUpperCase()).join("")}</ThemedText>
          </View>
        )}
        <View style={styles.identityInfo}>
          <ThemedText accessibilityRole="header" style={styles.title}>{clinician.fullName}</ThemedText>
          <ThemedText style={styles.role}>
            {clinician.roleTitle} · GDC {clinician.gdcNumber}
          </ThemedText>
        </View>
      </View>

      {/* Bio */}
      {clinician.bio || clinician.specialisms.length > 0 ? (
        <View style={styles.section}>
          <ThemedText accessibilityRole="header" style={styles.sectionTitle}>About</ThemedText>
          {clinician.bio ? <ThemedText style={styles.bioText}>{clinician.bio}</ThemedText> : null}
          {clinician.specialisms.length > 0 ? (
            <View style={styles.chipWrap}>
              {clinician.specialisms.map((spec) => (
                <ChipPill key={spec} label={spec} />
              ))}
            </View>
          ) : null}
        </View>
      ) : null}

      {/* Payment (D-07) */}
      {/* Wise flat row: outlined 48pt circle, semibold title, grey subtitle */}
      <ListRow
        inset="flush"
        left={<IconTile icon="creditCard" />}
        title="Paying for your visit"
        subtitle="Some treatments need a deposit when you book. You pay the rest at your visit."
      />
    </ScrollView>,
    // Sticky book CTA
    <View style={[styles.footerBar, { paddingBottom: bottomSpace(insets.bottom, spacing.md) }]}>
      <Button title={`Book with ${clinician.fullName}`} size="lg" onPress={handleBook} />
    </View>
  );
}

const styles = StyleSheet.create({
  avatar: {
    alignItems: "center",
    borderColor: colors.separator,
    borderRadius: 32,
    borderWidth: 1,
    height: 64,
    justifyContent: "center",
    width: 64,
  },
  avatarText: { fontSize: 24, lineHeight: 30, fontWeight: "600", color: colors.ink },
  bioText: { color: colors.label, fontSize: 16, lineHeight: 24 },
  chipWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.xs,
    marginTop: spacing.xxs,
  },
  container: {
    backgroundColor: colors.background,
    flex: 1,
  },
  content: {
    gap: spacing.lg,
    paddingHorizontal: spacing.gutter,
    paddingTop: spacing.xs,
    paddingBottom: spacing.xxl,
  },
  footerBar: {
    backgroundColor: colors.background,
    paddingHorizontal: spacing.gutter,
    paddingVertical: spacing.sm,
  },
  headerWrap: { paddingHorizontal: spacing.gutter },
  identity: {
    alignItems: "flex-start",
    gap: spacing.md,
  },
  identityInfo: {
    gap: spacing.xxs,
  },
  role: { color: colors.secondaryLabel, fontSize: 16, lineHeight: 24 },
  muted: { color: colors.secondaryLabel, fontSize: 14, lineHeight: 20 },
  section: { gap: spacing.sm },
  sectionTitle: { color: colors.label, fontSize: 22, lineHeight: 28, letterSpacing: -0.3, fontWeight: "600" },
  stateWrap: { paddingHorizontal: spacing.gutter },
  title: { color: colors.label, fontSize: 32, lineHeight: 38, letterSpacing: -0.8, fontWeight: "600" },
});
