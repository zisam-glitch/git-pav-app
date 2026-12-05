import { Pressable, StyleSheet, StyleProp, ViewStyle } from 'react-native';
import { safeHaptics } from '@/lib/haptics';
import { colors, radius, controlMetrics } from '@/theme';
import { sz } from '@/theme/scale';
import { AppIcon, type AppIconName } from './app-icon';

interface IconButtonProps {
  icon: AppIconName;
  /** Accessibility label — REQUIRED for icon-only buttons */
  label: string;
  onPress?: () => void;
  /** Stable id for end-to-end tests: survives a change of wording */
  testID?: string;
  size?: number;
  color?: string;
  /** Filled ink, soft grey fill (reference back/close buttons), or transparent */
  variant?: 'solid' | 'plain' | 'soft';
  /** Circle (Wise default) or rounded square */
  shape?: 'square' | 'circle';
  disabled?: boolean;
  haptic?: boolean;
  style?: StyleProp<ViewStyle>;
}

/**
 * IconButton — 40pt round icon action, as used for back, close and profile
 * buttons in Wise (soft grey circle, forest icon).
 * Always pass a label; icon-only buttons are invisible to screen readers otherwise.
 */
export function IconButton({
  icon,
  label,
  testID,
  onPress,
  size = 20,
  color = colors.ink,
  variant = 'plain',
  shape = 'circle',
  disabled = false,
  haptic = true,
  style,
}: IconButtonProps) {
  // Sizes are in iPhone 17 Pro points; the button is drawn at this screen's scale.
  const diameter = sz(Math.max(
    controlMetrics.iconButton.diameter,
    size + controlMetrics.iconButton.inset * 2
  ));

  const handlePress = () => {
    if (disabled) return;
    if (haptic) {
      safeHaptics.impactAsync('light').catch(() => {});
    }
    onPress?.();
  };

  return (
    <Pressable
      accessibilityRole="button"
      testID={testID}
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={handlePress}
      hitSlop={6}
      style={({ pressed }) => [
        styles.base,
        variant === 'solid' && styles.solid,
        variant === 'soft' && styles.soft,
        { width: diameter, height: diameter },
        shape === 'circle' && { borderRadius: diameter / 2, borderCurve: 'circular' },
        pressed && !disabled && styles.pressed,
        style,
      ]}
    >
      <AppIcon name={icon} size={size} color={variant === 'solid' ? colors.onInk : color} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.lg,
    borderCurve: 'continuous',
  },
  solid: {
    backgroundColor: colors.ink,
  },
  soft: {
    backgroundColor: colors.inkSubtle,
  },
  pressed: {
    opacity: 0.7,
  },
});
