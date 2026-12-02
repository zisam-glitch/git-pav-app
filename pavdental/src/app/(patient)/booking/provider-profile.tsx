import { View, StyleSheet, ScrollView, Image } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ThemedText, Button, AppIcon, ChipPill, FlowHeader, FormLoadError, FormLoading } from "@/components";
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
      {/* Identity */}
      <View style={styles.identity}>
        {clinician.photoUrl ? (
          <Image
            source={{ uri: clinician.photoUrl }}
            style={styles.avatar}
            accessibilityLabel={`Photo of ${clinician.fullName}`}
          />
        ) : (
          <View style={styles.avatar}>
            <ThemedText style={styles.avatarText}>{shortName.charAt(0)}</ThemedText>
          </View>
        )}
        <View style={styles.identityInfo}>
          <ThemedText accessibilityRole="header" style={styles.title}>{clinician.fullName}</ThemedText>
          <ThemedText style={styles.muted}>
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
      <View style={styles.section}>
        <View style={styles.paymentRow}>
          <AppIcon name="creditCard" size={20} color={colors.ink} />
          <ThemedText style={styles.paymentText}>Paying for your visit</ThemedText>
        </View>
        <ThemedText style={styles.muted}>
          Some treatments need a deposit when you book. You pay the rest at your visit.
        </ThemedText>
      </View>
    </ScrollView>,
    // Sticky book CTA
    <View style={[styles.footerBar, { paddingBottom: Math.max(spacing.md, insets.bottom) }]}>
      <Button title={`Book with ${clinician.fullName}`} size="lg" onPress={handleBook} />
    </View>
  );
}

const styles = StyleSheet.create({
  avatar: {
    alignItems: "center",
    borderColor: "#D6D6D3",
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
    gap: spacing.xxs,
    marginTop: spacing.xxs,
  },
  container: {
    backgroundColor: colors.background,
    flex: 1,
  },
  content: {
    gap: spacing.lg,
    paddingHorizontal: spacing.gutter,
    paddingVertical: spacing.md,
    paddingBottom: spacing.xxl,
  },
  footerBar: {
    backgroundColor: colors.background,
    paddingHorizontal: spacing.gutter,
    paddingVertical: spacing.sm,
  },
  headerWrap: { paddingHorizontal: spacing.gutter },
  identity: {
    alignItems: "center",
    flexDirection: "row",
    gap: spacing.md,
  },
  identityInfo: {
    flex: 1,
    gap: 2,
  },
  muted: { color: colors.secondaryLabel, fontSize: 14, lineHeight: 20 },
  paymentRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: spacing.xs,
  },
  paymentText: { color: colors.label, fontSize: 16, lineHeight: 22, fontWeight: "600" },
  section: { gap: spacing.xs },
  sectionTitle: { color: colors.label, fontSize: 22, lineHeight: 28, letterSpacing: -0.3, fontWeight: "600" },
  stateWrap: { paddingHorizontal: spacing.gutter },
  title: { color: colors.label, fontSize: 24, lineHeight: 30, letterSpacing: -0.4, fontWeight: "600" },
});
