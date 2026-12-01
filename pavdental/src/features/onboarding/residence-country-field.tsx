import { useState } from 'react';
import { Keyboard, Pressable, StyleSheet, View } from 'react-native';
import { AppIcon, ThemedText } from '@/components';
import { colors, controlMetrics, type } from '@/theme';
import { SelectionSheet } from './selection-sheet';

export const residenceCountries = ['England', 'Scotland', 'Wales', 'Northern Ireland'] as const;
export type ResidenceCountry = (typeof residenceCountries)[number];
const countries = residenceCountries.map((label) => ({ value: label, label }));
/** Current registration accepts UK residential addresses only. */
export function ResidenceCountryField({
  value,
  onChange,
}: {
  value: ResidenceCountry | '';
  onChange: (value: ResidenceCountry) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <View style={styles.group}>
      <ThemedText style={styles.label}>Country of residence</ThemedText>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Country of residence, ${value || 'Select country'}`}
        accessibilityHint="Opens the country selection"
        accessibilityState={{ expanded: open }}
        onPress={() => {
          Keyboard.dismiss();
          setOpen(true);
        }}
        style={[styles.field, open && styles.focused]}
      >
        <ThemedText style={[styles.value, !value && styles.placeholder]}>
          {value || 'Select country'}
        </ThemedText>
        <View style={styles.chevron}>
          <AppIcon name="chevronRight" size={20} color={colors.ink} />
        </View>
      </Pressable>
      <SelectionSheet
        visible={open}
        title="Country of residence"
        options={countries}
        selected={value}
        onSelect={(next) => {
          const country = residenceCountries.find((country) => country === next);
          if (country) onChange(country);
        }}
        onClose={() => setOpen(false)}
        note="Choose the country within the United Kingdom where you live."
      />
    </View>
  );
}
const styles = StyleSheet.create({
  group: { gap: 4 },
  label: { ...type.fieldLabel },
  field: {
    borderCurve: 'continuous',
    minHeight: controlMetrics.field.height,
    borderWidth: controlMetrics.field.borderWidth,
    borderColor: colors.inputUnderline,
    borderRadius: controlMetrics.field.radius,
    paddingHorizontal: controlMetrics.field.inset - controlMetrics.field.borderWidth,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  placeholder: { color: colors.tertiaryLabel },
  focused: {
    borderWidth: controlMetrics.field.focusBorderWidth,
    borderColor: colors.ink,
    paddingHorizontal: controlMetrics.field.inset - controlMetrics.field.focusBorderWidth,
  },
  value: { flex: 1, fontSize: 16, lineHeight: 22, color: colors.label },
  chevron: { transform: [{ rotate: '90deg' }] },
});
