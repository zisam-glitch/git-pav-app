import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { colors, radius, spacing } from "@/theme";
import { AppIcon } from "./app-icon";
import { Illustration, type IllustrationName } from "./illustrations";
import { ThemedText } from "./themed-text";

interface ArtCalloutProps {
  /** Painted 3D art on the left, in place of an icon. */
  art: IllustrationName;
  title: string;
  body: string;
  /** Underlined link under the text, like Wise's "Invite friends". */
  actionLabel?: string;
  /** Runs from the link, and from the whole card when it has no link. */
  onPress?: () => void;
  /** Shows a close button in the corner. */
  onDismiss?: () => void;
  /** Read for the whole card when it is one button (no link). */
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}

/**
 * ArtCallout — a grey card led by a piece of painted art, then a bold title,
 * a short line and one link (Wise's "Earn 100 SGD…" referral card). Used for
 * the cards that point somewhere: an emergency, an empty record.
 *
 * With a link, only the link is a button; without one, the whole card is.
 */
export function ArtCallout({ art, title, body, actionLabel, onPress, onDismiss, accessibilityLabel, style }: ArtCalloutProps) {
  const wholeCard = onPress && !actionLabel;
  const content = (
    <>
      <Illustration name={art} size={ART} style={styles.art} />
      <View style={[styles.text, onDismiss ? styles.textBesideClose : null]}>
        <ThemedText variant="headline" style={styles.title}>{title}</ThemedText>
        <ThemedText variant="footnote" style={styles.body}>{body}</ThemedText>
        {actionLabel && onPress ? (
          <Pressable accessibilityRole="button" accessibilityLabel={actionLabel} onPress={onPress} hitSlop={8}
            style={({ pressed }) => [styles.link, pressed && styles.pressed]}>
            <ThemedText style={styles.linkText}>{actionLabel}</ThemedText>
          </Pressable>
        ) : null}
      </View>
      {wholeCard && !onDismiss ? <AppIcon name="chevronRight" size={16} color={colors.ink} /> : null}
      {onDismiss ? (
        <Pressable accessibilityRole="button" accessibilityLabel="Dismiss" onPress={onDismiss} hitSlop={8}
          style={({ pressed }) => [styles.close, pressed && styles.pressed]}>
          <AppIcon name="close" size={16} color={colors.ink} />
        </Pressable>
      ) : null}
    </>
  );

  if (wholeCard) {
    return (
      <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? title} onPress={onPress}
        style={({ pressed }) => [styles.card, style, pressed && styles.pressed]}>
        {content}
      </Pressable>
    );
  }
  return <View style={[styles.card, style]}>{content}</View>;
}

const ART = 112;

const styles = StyleSheet.create({
  art: { marginLeft: -spacing.sm, marginVertical: -spacing.sm },
  body: { color: colors.secondaryLabel },
  card: {
    alignItems: "center",
    backgroundColor: colors.inkSubtle,
    borderRadius: radius.lg,
    flexDirection: "row",
    gap: spacing.sm,
    minHeight: 128,
    overflow: "hidden",
    padding: spacing.md,
  },
  close: {
    alignItems: "center",
    backgroundColor: colors.background,
    borderRadius: radius.full,
    height: 28,
    justifyContent: "center",
    position: "absolute",
    right: spacing.sm,
    top: spacing.sm,
    width: 28,
  },
  link: { alignSelf: "flex-start", marginTop: spacing.xs, minHeight: 24, justifyContent: "center" },
  linkText: { color: colors.ink, fontSize: 15, fontWeight: "600", lineHeight: 20, textDecorationLine: "underline" },
  pressed: { opacity: 0.7 },
  text: { flex: 1, gap: spacing.xxs },
  textBesideClose: { paddingRight: spacing.lg },
  title: { color: colors.label },
});
