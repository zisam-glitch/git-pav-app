import { type PropsWithChildren } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, IconButton, ThemedText, bottomSpace } from '@/components';
import { authVisuals } from '@/features/auth/auth-visuals';
import { colors, controlMetrics } from '@/theme';

/** Inset detail form, following Wise's edit-name and preference sheets. */
export function SetupDetailSheet({
  visible,
  title,
  description,
  onClose,
  onSave,
  children,
}: PropsWithChildren<{
  visible: boolean;
  title: string;
  description?: string;
  onClose: () => void;
  onSave: () => void;
}>) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.overlay}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessible={false} />
        <View
          style={[styles.sheet, { marginBottom: bottomSpace(insets.bottom, 12) }]}
          accessibilityViewIsModal
        >
          <View style={styles.closeRow}>
            <IconButton
              icon="close"
              label={`Close ${title.toLowerCase()}`}
              variant="soft"
              size={24}
              style={styles.close}
              onPress={onClose}
            />
          </View>
          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <ThemedText accessibilityRole="header" style={styles.title}>
              {title}
            </ThemedText>
            {description && <ThemedText style={styles.description}>{description}</ThemedText>}
            <View style={styles.fields}>{children}</View>
          </ScrollView>
          <View style={styles.footer}>
            <Button title="Save choice" style={styles.save} onPress={onSave} />
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: colors.scrim },
  sheet: {
    backgroundColor: authVisuals.canvas,
    marginHorizontal: 8,
    borderRadius: 32,
    maxHeight: '90%',
    overflow: 'hidden',
  },
  closeRow: { padding: 16, paddingBottom: 8, alignItems: 'flex-end' },
  close: { width: 32, height: 32, backgroundColor: authVisuals.control },
  scroll: { flexShrink: 1 },
  content: { padding: 16, paddingTop: 8, gap: 16 },
  title: { fontSize: 24, lineHeight: 30, fontWeight: '600', color: colors.label },
  description: { fontSize: 16, lineHeight: 24, color: colors.secondaryLabel },
  fields: { gap: 24, paddingTop: 8 },
  footer: { padding: 16, paddingTop: 24 },
  save: { minHeight: controlMetrics.button.compactHeight },
});
