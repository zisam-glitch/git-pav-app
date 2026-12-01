import { useState } from 'react';
import {
  TextInput,
  TextInputProps,
  View,
  StyleSheet,
  StyleProp,
  ViewStyle,
  TextStyle,
} from 'react-native';
import { colors, spacing, type, controlMetrics } from '@/theme';
import { ThemedText } from './themed-text';

export type InputState = 'default' | 'focused' | 'error' | 'disabled';

interface InputProps extends Omit<TextInputProps, 'style'> {
  /** Field label — sits above the field in bold, as in Wise */
  label?: string;
  /** Inline error message — renders the input in error state */
  error?: string;
  /** Hint text rendered below the input */
  hint?: string;
  /** Disable the field */
  disabled?: boolean;
  containerStyle?: StyleProp<ViewStyle>;
  /** Optional slot rendered inside the right edge of input */
  rightSlot?: React.ReactNode;
  leftSlot?: React.ReactNode;
  /** Optional refinements for compact authentication forms. */
  fieldStyle?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
  labelStyle?: StyleProp<TextStyle>;
  inputRef?: React.Ref<TextInput>;
}

/**
 * Input — Wise text field: bold 14pt label above a white field with a 1pt
 * grey border and 10pt corners. The border turns 3pt forest green on focus
 * and red on error; the error message sits under the field.
 */
export function Input({
  label,
  error,
  hint,
  disabled = false,
  containerStyle,
  rightSlot,
  leftSlot,
  fieldStyle,
  textStyle,
  labelStyle,
  inputRef,
  onFocus,
  onBlur,
  placeholder,
  multiline,
  ...props
}: InputProps) {
  const [isFocused, setIsFocused] = useState(false);
  const hasError = !!error;

  const fieldOverrides = StyleSheet.flatten(fieldStyle);
  const border =
    fieldOverrides?.borderColor ??
    (hasError ? colors.danger : isFocused ? colors.ink : colors.inputUnderline);
  const borderWidth =
    hasError || isFocused
      ? controlMetrics.field.focusBorderWidth
      : controlMetrics.field.borderWidth;

  return (
    <View style={[styles.container, containerStyle]}>
      {label ? (
        <ThemedText
          variant="fieldLabel"
          style={[styles.label, labelStyle]}
          numberOfLines={2}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          {label}
        </ThemedText>
      ) : null}
      <View
        style={[
          styles.field,
          multiline && styles.fieldMultiline,
          disabled && styles.fieldDisabled,
          fieldStyle,
          styles.borderless,
        ]}
      >
        <View
          pointerEvents="none"
          accessible={false}
          style={[
            styles.outline,
            {
              borderColor: border,
              borderWidth,
              borderRadius: fieldOverrides?.borderRadius ?? controlMetrics.field.radius,
            },
          ]}
        />
        {leftSlot ? <View style={styles.leftSlot}>{leftSlot}</View> : null}
        <TextInput
          {...props}
          ref={inputRef}
          multiline={multiline}
          editable={!disabled}
          placeholder={placeholder}
          placeholderTextColor={colors.tertiaryLabel}
          // A label passed by the caller wins; an empty label ("" is used where the
          // field has no visible title) falls back to the placeholder, so a screen
          // reader never meets an unnamed field.
          accessibilityLabel={props.accessibilityLabel || label || placeholder}
          accessibilityHint={hint}
          accessibilityState={{ disabled }}
          onFocus={(e) => {
            setIsFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setIsFocused(false);
            onBlur?.(e);
          }}
          style={[styles.input, multiline && styles.inputMultiline, textStyle]}
        />
        {rightSlot ? <View style={styles.rightSlot}>{rightSlot}</View> : null}
      </View>

      {hasError ? (
        <ThemedText
          variant="caption"
          style={styles.error}
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
        >
          {error}
        </ThemedText>
      ) : hint ? (
        <ThemedText variant="caption" style={styles.hint}>
          {hint}
        </ThemedText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: controlMetrics.field.labelGap,
  },
  error: {
    color: colors.danger,
  },
  hint: {
    color: colors.secondaryLabel,
  },
  label: {
    color: colors.label,
    fontWeight: '600',
  },
  field: {
    minHeight: controlMetrics.field.height,
    paddingHorizontal: controlMetrics.field.inset,
    backgroundColor: colors.tertiaryBackground,
    borderRadius: controlMetrics.field.radius,
    borderCurve: 'continuous',
    flexDirection: 'row',
    alignItems: 'center',
  },
  borderless: { borderWidth: 0 },
  outline: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    borderCurve: 'continuous',
  },
  fieldMultiline: {
    alignItems: 'flex-start',
    minHeight: 112,
    paddingVertical: spacing.sm,
  },
  fieldDisabled: {
    backgroundColor: colors.inkSubtle,
    opacity: 0.7,
  },
  input: {
    ...type.body,
    flex: 1,
    color: colors.label,
    minHeight: 24,
    fontFamily: 'Inter-Regular',
    fontWeight: 'normal',
    lineHeight: undefined,
    includeFontPadding: false,
    textAlignVertical: 'center',
    alignSelf: 'stretch',
    paddingVertical: 0,
    paddingHorizontal: 0,
  },
  inputMultiline: {
    lineHeight: type.body.lineHeight,
    minHeight: 88,
    paddingVertical: 0,
    textAlignVertical: 'top',
  },
  leftSlot: { alignItems: 'center', justifyContent: 'center', marginRight: spacing.xs },
  rightSlot: {
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: spacing.xs,
  },
});
