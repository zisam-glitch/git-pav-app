import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IconButton, ThemedText, bottomSpace } from '@/components';
import { authVisuals } from '@/features/auth/auth-visuals';
import { colors } from '@/theme';

export function SelectionSheet({
  visible,
  title,
  options,
  selected,
  onSelect,
  onClose,
  note,
}: {
  visible: boolean;
  title: string;
  options: readonly { value: string; label: string }[];
  selected: string;
  onSelect: (value: string) => void;
  onClose: () => void;
  note?: string;
}) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.scrim}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessible={false} />
        <View
          style={[styles.sheet, { marginBottom: bottomSpace(insets.bottom, 12) }]}
          accessibilityViewIsModal
        >
          <View style={styles.header}>
            <View style={styles.closeRow}>
              <IconButton
                icon="close"
                label={`Close ${title.toLowerCase()} selection`}
                size={24}
                variant="soft"
                style={styles.close}
                onPress={onClose}
              />
            </View>
            <ThemedText accessibilityRole="header" style={styles.title}>
              {title}
            </ThemedText>
          </View>
          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.options}
          >
            {options.map((option) => (
              <Pressable
                key={option.value}
                accessibilityRole="radio"
                accessibilityLabel={option.label}
                accessibilityState={{ checked: selected === option.value }}
                onPress={() => {
                  onSelect(option.value);
                  onClose();
                }}
                style={({ pressed }) => [styles.row, pressed && styles.pressed]}
              >
                <ThemedText style={styles.option}>{option.label}</ThemedText>
                <View style={[styles.radio, selected === option.value && styles.selected]} />
              </Pressable>
            ))}
            {note && <ThemedText style={styles.note}>{note}</ThemedText>}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}
const styles = StyleSheet.create({
  scrim: { flex: 1, justifyContent: 'flex-end', backgroundColor: colors.scrim },
  sheet: {
    backgroundColor: authVisuals.canvas,
    marginHorizontal: 8,
    borderRadius: 32,
    maxHeight: '88%',
    overflow: 'hidden',
  },
  header: { padding: 16, gap: 24 },
  closeRow: { alignItems: 'flex-end' },
  close: { width: 32, height: 32, backgroundColor: authVisuals.control },
  title: { fontSize: 24, lineHeight: 30, fontWeight: '600', color: colors.label },
  options: { paddingBottom: 16 },
  row: {
    minHeight: 80,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  option: { flex: 1, fontSize: 16, lineHeight: 22, fontWeight: '600', color: colors.label },
  radio: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.inputUnderline,
  },
  selected: { borderWidth: 7, borderColor: colors.ink },
  pressed: { backgroundColor: authVisuals.control },
  note: {
    fontSize: 14,
    lineHeight: 20,
    color: colors.secondaryLabel,
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
});
