import { View, StyleSheet, ScrollView } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ThemedText, Card, Button, AppIcon, Illustration, ListRow, IconTile, bottomSpace } from "@/components";
import { colors, spacing } from "@/theme";

// ─── Van coverage not available ────────────────────────────────────────────────
// Clear, non-apologetic explanation with the three alternative channels as
// equal options. Reached from service-area when the postcode is out of range.

export default function VanNotCoveredScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const alternatives = [
    {
      icon: "plus" as const,
      title: "Visit a practice",
      desc: "Book a visit at one of our clinics.",
      route: "/(patient)/booking/service-catalog" as const,
    },
    {
      icon: "video" as const,
      title: "Video consult",
      desc: "Book a video appointment: a dentist can assess, prescribe and refer.",
      route: "/(patient)/booking/service-catalog?channel=video" as const,
    },
  ];

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.hero}>
          <Illustration name="vanComplete" size={140} />
          <ThemedText variant="largeTitle" accessibilityRole="header" style={styles.title}>
            The van doesn't reach you yet
          </ThemedText>
          <ThemedText style={styles.subtitle}>
            Our dental vans only visit the areas they currently serve, and this
            address isn't in one of them.
          </ThemedText>
        </View>

        {/* Wise "Choose a verification method": grey label over a hairline, then
            72pt rows with a 48pt outlined circle and a chevron */}
        <View style={styles.sectionHead}>
          <ThemedText variant="overline">In the meantime</ThemedText>
        </View>
        <View style={styles.optionList}>
          {alternatives.map((opt) => (
            <ListRow
              key={opt.title}
              inset="flush"
              title={opt.title}
              subtitle={opt.desc}
              left={<IconTile icon={opt.icon} />}
              chevron
              accessibilityLabel={opt.title}
              onPress={() => router.push(opt.route as never)}
            />
          ))}
        </View>

        <Card elevation="flat" style={styles.routeNote}>
          <AppIcon name="mapPin" size={15} color={colors.secondaryLabel} />
          <ThemedText variant="caption" style={styles.routeNoteText}>
            We add van areas over time, so it's worth checking your postcode again later.
          </ThemedText>
        </Card>
      </ScrollView>

      <View style={[styles.footerBar, { paddingBottom: bottomSpace(insets.bottom, spacing.md) }]}>
        <Button title="Back to care options" variant="secondary" size="lg" onPress={() => router.back()} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.background,
    flex: 1,
  },
  content: {
    gap: spacing.sm,
    paddingHorizontal: spacing.gutter,
    paddingVertical: spacing.md,
    paddingBottom: spacing.xxl,
  },
  footerBar: {
    backgroundColor: colors.background,
    paddingHorizontal: spacing.gutter,
    paddingVertical: spacing.sm,
  },
  hero: {
    alignItems: "center",
    gap: spacing.xs,
    paddingVertical: spacing.md,
  },
  optionList: {
    gap: 0,
  },
  sectionHead: {
    borderBottomColor: colors.separator,
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingBottom: spacing.xs,
  },
  routeNote: {
    alignItems: "center",
    backgroundColor: colors.systemBackground,
    flexDirection: "row",
    gap: spacing.xs,
    marginTop: spacing.sm,
    padding: spacing.md,
  },
  routeNoteText: {
    color: colors.secondaryLabel,
    flex: 1,
    lineHeight: 18,
  },
  subtitle: {
    color: colors.secondaryLabel,
    fontSize: 16,
    lineHeight: 24,
    textAlign: "center",
  },
  title: {
    color: colors.label,
    fontSize: 32,
    letterSpacing: -0.8,
    lineHeight: 38,
    textAlign: "center",
  },
});
