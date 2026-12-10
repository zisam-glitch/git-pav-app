import { useState } from "react";
import { Pressable, StyleSheet, StyleProp, ViewStyle } from "react-native";
import { colors, controlMetrics, spacing } from "@/theme";
import { searchCountries, type PhoneCountry } from "@/features/auth/phone-countries";
import { ThemedText } from "./themed-text";
import { Sheet } from "./sheet";
import { Input } from "./input";
import { ListRow } from "./list-row";
import { AppIcon } from "./app-icon";

interface CountryCodePickerProps {
  value: PhoneCountry;
  onChange: (country: PhoneCountry) => void;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}

/**
 * CountryCodePicker — the calling-code box in front of a phone field. Tapping
 * it opens a sheet listing countries, with a search field; picking one closes
 * the sheet. Build the number with `toE164` from phone-countries.
 */
export function CountryCodePicker({ value, onChange, disabled, style }: CountryCodePickerProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const results = searchCountries(query);

  const close = () => {
    setOpen(false);
    setQuery("");
  };

  return (
    <>
      <Pressable
        testID="country-code-picker"
        accessibilityRole="button"
        accessibilityLabel={`Country code ${value.name} ${value.dial}`}
        accessibilityHint="Opens a list of countries"
        accessibilityState={{ disabled: Boolean(disabled) }}
        disabled={disabled}
        onPress={() => setOpen(true)}
        style={({ pressed }) => [styles.box, pressed && styles.pressed, style]}
      >
        <ThemedText variant="body">{value.dial}</ThemedText>
      </Pressable>

      <Sheet visible={open} onClose={close} title="Country code">
        <Input
          accessibilityLabel="Search countries"
          placeholder="Search"
          autoCorrect={false}
          autoCapitalize="none"
          value={query}
          onChangeText={setQuery}
          leftSlot={<AppIcon name="search" size={20} color={colors.label} />}
        />
        {results.length === 0 ? (
          <ThemedText variant="subhead">No country matches “{query.trim()}”.</ThemedText>
        ) : (
          results.map((country, i) => (
            <ListRow
              key={country.iso}
              testID={`country-${country.iso}`}
              inset="flush"
              title={country.name}
              subtitle={country.dial}
              separator={i < results.length - 1}
              right={
                country.iso === value.iso ? (
                  <AppIcon name="check" size={20} color={colors.ink} />
                ) : undefined
              }
              accessibilityLabel={`${country.name} ${country.dial}${country.iso === value.iso ? ", selected" : ""}`}
              onPress={() => {
                onChange(country);
                close();
              }}
            />
          ))
        )}
      </Sheet>
    </>
  );
}

const styles = StyleSheet.create({
  box: {
    minWidth: 76,
    minHeight: controlMetrics.field.height,
    paddingHorizontal: spacing.sm,
    borderWidth: controlMetrics.field.focusBorderWidth,
    borderColor: colors.ink,
    borderRadius: controlMetrics.field.radius,
    borderCurve: "continuous",
    alignItems: "center",
    justifyContent: "center",
  },
  pressed: {
    opacity: 0.6,
  },
});
