import { Text, TextProps, StyleSheet, type TextStyle } from 'react-native';
import { type as baseType, uiFontFamily } from '@/theme';
import { scaleStyles } from '@/theme/scale';

// The text presets, scaled to this screen like every other size (theme/scale.ts).
const type = scaleStyles(baseType);

type TypeVariant = keyof typeof type;

interface ThemedTextProps extends TextProps {
  /** One of the named text style presets from src/theme/typography.ts */
  variant?: TypeVariant;
}

/**
 * ThemedText — the only way to render text in this app.
 * Screens and components must never set fontSize, fontWeight, or color directly.
 */
export function ThemedText({
  variant = 'body',
  style,
  maxFontSizeMultiplier = 1.5,
  ...props
}: ThemedTextProps) {
  const resolved: TextStyle = StyleSheet.flatten([type[variant], style]);
  const useUiFont = !resolved.fontFamily || resolved.fontFamily.startsWith('Inter-');
  return (
    <Text
      style={[
        type[variant],
        style,
        useUiFont && styles.naturalWeight,
        useUiFont && { fontFamily: uiFontFamily(resolved.fontWeight) },
      ]}
      maxFontSizeMultiplier={maxFontSizeMultiplier}
      {...props}
    />
  );
}

const styles = StyleSheet.create({ naturalWeight: { fontWeight: 'normal' } });
