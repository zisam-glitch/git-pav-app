import { View, StyleSheet, Linking } from "react-native";
import { FormFrame, ListRow, IconTile } from "@/components";
import { usePracticeHours } from "@/features/hooks/use-dental-api";
import { helpActions, IF_THE_APP_FAILS } from "@/features/help/help-content";

const ICONS = { call: "phone", email: "mail", urgent: "heart", emergency: "alert" } as const;

// Wise help list (Mobbin ee5b6cbe): back circle, large title, flat rows.
export default function HelpScreen() {
  const { hoursText } = usePracticeHours();
  const actions = helpActions(hoursText);

  return (
    <FormFrame title="Help and contact" summary={IF_THE_APP_FAILS}>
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
  list: { marginTop: 16 },
});
