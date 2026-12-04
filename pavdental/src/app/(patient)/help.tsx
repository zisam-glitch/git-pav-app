import { View, StyleSheet, Linking } from "react-native";
import { FormFrame, ListRow, IconTile, ThemedText } from "@/components";
import { colors, spacing } from "@/theme";
import { usePracticeHours } from "@/features/hooks/use-dental-api";
import { helpActions, IF_THE_APP_FAILS } from "@/features/help/help-content";

const ICONS = { call: "phone", email: "mail", urgent: "heart", emergency: "alert" } as const;

// Wise help home (Mobbin 7cd4b3c8): back circle, large title, then a grey
// 14pt caption over a full-width hairline ("Explore all topics") and flat
// 72pt rows with an outlined 48pt circle, title, two-line detail and chevron.
export default function HelpScreen() {
  const { hoursText } = usePracticeHours();
  const actions = helpActions(hoursText);

  return (
    <FormFrame title="Help and contact" summary={IF_THE_APP_FAILS}>
      <View style={styles.caption}>
        <ThemedText variant="overline">Ways to reach us</ThemedText>
      </View>
      <View style={styles.list}>
        {actions.map((a) => (
          <ListRow
            key={a.id}
            inset="flush"
            title={a.title}
            subtitle={a.detail}
            left={<IconTile icon={ICONS[a.id] as never} />}
            chevron
            onPress={() => Linking.openURL(a.url).catch(() => {})}
            accessibilityLabel={`${a.title}. ${a.detail}`}
          />
        ))}
      </View>
    </FormFrame>
  );
}

const styles = StyleSheet.create({
  caption: {
    borderBottomColor: colors.separator,
    borderBottomWidth: StyleSheet.hairlineWidth,
    marginTop: spacing.lg,
    paddingBottom: spacing.xs,
  },
  list: { marginTop: spacing.xxs },
});
