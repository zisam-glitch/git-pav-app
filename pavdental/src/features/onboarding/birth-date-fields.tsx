import { useState } from 'react';
import { Keyboard, Pressable, StyleSheet, View } from 'react-native';
import { AppIcon, ThemedText } from '@/components';
import { AuthInput } from '@/features/auth/auth-form';
import { SelectionSheet } from './selection-sheet';
import { colors, spacing, controlMetrics } from '@/theme';

const months = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];
export function BirthDateFields({
  value,
  onChange,
  error,
}: {
  value: string;
  onChange: (value: string) => void;
  error?: string;
}) {
  const [day = '', month = '', year = ''] = value.split('/');
  const [open, setOpen] = useState(false);
  return (
    <View style={styles.group}>
      <ThemedText variant="footnote" style={styles.label}>
        Date of birth
      </ThemedText>
      <View style={styles.row}>
        <AuthInput
          label="Day"
          labelStyle={styles.segmentLabel}
          accessibilityLabel="Date of birth, day"
          containerStyle={styles.day}
          value={day}
          keyboardType="number-pad"
          maxLength={2}
          fieldStyle={error && styles.invalid}
          onChangeText={(text) => onChange(`${text.replace(/\D/g, '')}/${month}/${year}`)}
        />
        <View style={styles.month}>
          <ThemedText variant="footnote" style={[styles.label, styles.segmentLabel]}>
            Month
          </ThemedText>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Date of birth, month${month ? `, ${months[Number(month) - 1]}` : ''}`}
            onPress={() => {
              Keyboard.dismiss();
              setOpen(true);
            }}
            style={[styles.monthField, open && styles.focused, error && styles.invalid]}
          >
            <ThemedText style={[styles.monthValue, !month && styles.placeholder]}>
              {month ? months[Number(month) - 1] : 'Select'}
            </ThemedText>
            <View style={styles.chevron}>
              <AppIcon name="chevronRight" size={20} color={colors.ink} />
            </View>
          </Pressable>
        </View>
        <AuthInput
          label="Year"
          labelStyle={styles.segmentLabel}
          accessibilityLabel="Date of birth, year"
          containerStyle={styles.year}
          value={year}
          keyboardType="number-pad"
          maxLength={4}
          fieldStyle={error && styles.invalid}
          onChangeText={(text) => onChange(`${day}/${month}/${text.replace(/\D/g, '')}`)}
        />
      </View>
      {error && (
        <ThemedText variant="caption" style={styles.error} accessibilityRole="alert">
          {error}
        </ThemedText>
      )}
      <SelectionSheet
        visible={open}
        title="Month"
        options={months.map((label, i) => ({ label, value: String(i + 1).padStart(2, '0') }))}
        selected={month}
        onSelect={(nextMonth) => onChange(`${day}/${nextMonth}/${year}`)}
        onClose={() => setOpen(false)}
      />
    </View>
  );
}
const styles = StyleSheet.create({
  group: { gap: spacing.xxs },
  row: { flexDirection: 'row', gap: spacing.md },
  day: { flex: 1 },
  month: { flex: 2.2, gap: spacing.xxs },
  year: { flex: 1 },
  segmentLabel: { fontWeight: '400' },
  label: { fontWeight: '600', color: colors.label },
  monthField: {
    minHeight: controlMetrics.field.height,
    borderWidth: controlMetrics.field.borderWidth,
    borderColor: colors.inputUnderline,
    borderRadius: controlMetrics.field.radius,
    borderCurve: 'continuous',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: controlMetrics.field.inset - controlMetrics.field.borderWidth,
    gap: spacing.xxs,
  },
  focused: {
    borderWidth: controlMetrics.field.focusBorderWidth,
    borderColor: colors.ink,
    paddingHorizontal: controlMetrics.field.inset - controlMetrics.field.focusBorderWidth,
  },
  monthValue: { flex: 1 },
  placeholder: { color: colors.tertiaryLabel },
  chevron: { transform: [{ rotate: '90deg' }] },
  invalid: { borderColor: colors.danger },
  error: { color: colors.danger },
});
