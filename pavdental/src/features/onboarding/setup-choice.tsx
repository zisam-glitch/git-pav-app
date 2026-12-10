import { Pressable, View, StyleSheet } from 'react-native';
import { AppIcon, IconTile, ThemedText, type AppIconName } from '@/components';
import { colors, sizes, spacing, type } from '@/theme';

export function SetupChoice({
  icon,
  title,
  description,
  requirement,
  status,
  onPress,
  label,
}: {
  icon: AppIconName;
  title: string;
  description?: string;
  requirement?: string;
  status?: string;
  onPress: () => void;
  label: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint="Opens details and choices"
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <IconTile icon={icon} tone="fill" />
      <View style={styles.copy}>
        <ThemedText style={styles.title}>{title}</ThemedText>
        {(requirement || status) && (
          <ThemedText style={styles.requirement}>
            {[requirement, status].filter(Boolean).join(' · ')}
          </ThemedText>
        )}
        {description && <ThemedText style={styles.description}>{description}</ThemedText>}
      </View>
      <AppIcon name="chevronRight" size={20} color={colors.ink} />
    </Pressable>
  );
}
const styles = StyleSheet.create({
  // Wise list row: 72pt, 48pt outlined circle, 16pt gaps, 2pt title/subtitle gap.
  row: { minHeight: sizes.row, paddingVertical: spacing.sm, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  pressed: { opacity: 0.65 },
  copy: { flex: 1, gap: 2 },
  title: { ...type.headline },
  requirement: { ...type.footnote },
  description: { ...type.footnote },
});
