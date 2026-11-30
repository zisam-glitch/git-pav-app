import { Pressable, View, StyleSheet } from 'react-native';
import { AppIcon, ThemedText, type AppIconName } from '@/components';
import { colors, sizes, type } from '@/theme';
import { authVisuals } from '@/features/auth/auth-visuals';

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
      <View style={styles.icon}>
        <AppIcon name={icon} size={24} color={colors.label} />
      </View>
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
  row: { paddingVertical: 16, flexDirection: 'row', alignItems: 'center', gap: 16 },
  pressed: { opacity: 0.65 },
  icon: {
    width: sizes.iconTile,
    height: sizes.iconTile,
    borderRadius: sizes.iconTile / 2,
    backgroundColor: authVisuals.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  copy: { flex: 1, gap: 6 },
  title: { ...type.headline },
  requirement: { ...type.footnote },
  description: { ...type.footnote },
});
