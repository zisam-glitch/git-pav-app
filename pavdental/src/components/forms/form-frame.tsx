import type { ReactNode } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { FlowHeader } from "../flow-header";
import { Skeleton } from "../loading-skeleton";
import { ThemedText } from "../themed-text";
import { colors, spacing } from "@/theme";

// Shared frame for the profile detail forms, after Wise's edit-details screens
// (Mobbin fe024deb, f16db631): back circle, large title, the fields, and the
// save button pinned above the tab bar or the keyboard.

interface FormFrameProps {
  title: string;
  summary?: string;
  children?: ReactNode;
  /** Pinned under the scrolling fields: the save button. */
  footer?: ReactNode;
  /** Close action when the screen is a modal; defaults to going back. */
  onBack?: () => void;
}

export function FormFrame({ title, summary, children, footer, onBack }: FormFrameProps) {
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView style={[styles.screen, { paddingTop: insets.top }]} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <FlowHeader insetHandled onBack={onBack} />
        <ThemedText accessibilityRole="header" style={styles.title}>{title}</ThemedText>
        {summary ? <ThemedText style={styles.summary}>{summary}</ThemedText> : null}
        {children}
      </ScrollView>
      {footer ? <View style={styles.footer}>{footer}</View> : null}
    </KeyboardAvoidingView>
  );
}

/** A section heading inside a form, 22/28 like the Records screens. */
export function FormSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <ThemedText accessibilityRole="header" style={styles.sectionTitle}>{title}</ThemedText>
      {children}
    </View>
  );
}

export function FormLoading({ label }: { label: string }) {
  return (
    <View accessibilityLabel={label} style={styles.loading}>
      {[0, 1, 2, 3].map((k) => <View key={k} style={styles.skeletonField}>
        <Skeleton width="35%" height={16} />
        <Skeleton height={52} borderRadius={12} />
      </View>)}
    </View>
  );
}

/** First-load failure: say what happened and offer to try again. */
export function FormLoadError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <View style={styles.notice}>
      <ThemedText accessibilityRole="alert" style={styles.muted}>{message}</ThemedText>
      <Pressable accessibilityRole="button" accessibilityLabel="Try again" onPress={onRetry} style={styles.linkTarget}>
        <ThemedText style={styles.link}>Try again</ThemedText>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: spacing.gutter, paddingBottom: 32, gap: 0 },
  title: { fontSize: 32, lineHeight: 38, letterSpacing: -0.8, fontWeight: "600", color: colors.label, marginTop: 16 },
  summary: { fontSize: 16, lineHeight: 24, color: colors.secondaryLabel, marginTop: 8 },
  section: { gap: 12, marginTop: 32 },
  sectionTitle: { fontSize: 22, lineHeight: 28, letterSpacing: -0.3, fontWeight: "600", color: colors.label },
  footer: { paddingHorizontal: spacing.gutter, paddingTop: 12, paddingBottom: 12, backgroundColor: colors.background, borderTopWidth: 1, borderTopColor: colors.separator },
  loading: { gap: 24, marginTop: 32 },
  skeletonField: { gap: 8 },
  notice: { gap: 4, marginTop: 24 },
  muted: { fontSize: 14, lineHeight: 20, color: colors.secondaryLabel },
  linkTarget: { minHeight: 44, justifyContent: "center", alignSelf: "flex-start" },
  link: { color: colors.ink, fontSize: 14, lineHeight: 20, fontWeight: "600", textDecorationLine: "underline" },
});
