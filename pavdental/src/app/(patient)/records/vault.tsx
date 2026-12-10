import { useState } from "react";
import { Alert, FlatList, Linking, Pressable, RefreshControl, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AppIcon, Button, EmptyState, FlowHeader, Skeleton, ThemedText, type AppIconName } from "@/components";
import { usePullToRefresh } from "@/lib/pull-to-refresh";
import { colors, spacing } from "@/theme";
import { ukDateLabel } from "@/features/booking/uk-time";
import { useDocumentVault } from "@/features/hooks/use-dental-api";
import { useCurrentUser } from "@/features/auth/auth-store";
import { documentUrl, freshDocumentUrl, type DocumentLinkLike } from "@/features/records/document-link";

// Documents. Wise activity-list rows (Mobbin dbd8e658); the whole row opens
// the document. Links are signed and short-lived, so an expired one is
// refreshed before opening.

interface VaultDoc extends DocumentLinkLike {
  title: string;
  docType?: string;
  type?: string;
  createdAt?: string;
  fileSizeBytes?: number | string | null;
}

const DOC_ICON: Record<string, AppIconName> = { xray: "image", prescription: "pill", invoice: "receipt", gdpr_sar_export: "shieldCheck" };

function docMeta(doc: VaultDoc): string {
  const date = doc.createdAt ? ukDateLabel(new Date(doc.createdAt), { day: "numeric", month: "short", year: "numeric" }) : "Date not recorded";
  // The server can send the size as a string or leave it out.
  const sizeBytes = Number(doc.fileSizeBytes);
  return Number.isFinite(sizeBytes) && sizeBytes > 0 ? `${date} · ${Math.round(sizeBytes / 1024)} KB` : date;
}

export default function DocumentVaultScreen() {
  const insets = useSafeAreaInsets();
  const refresh = usePullToRefresh();
  const userId = useCurrentUser()?.id || "";
  const { data: apiDocs, isLoading, isError, refetch, fetchNextPage, hasNextPage, isFetchingNextPage } = useDocumentVault(userId);
  const [opening, setOpening] = useState<string | null>(null);
  const loaded = apiDocs !== undefined;
  const documents = (apiDocs ?? []) as VaultDoc[];
  const loadMore = () => { if (hasNextPage && !isFetchingNextPage) fetchNextPage?.(); };

  const open = async (doc: VaultDoc) => {
    setOpening(doc.id);
    try {
      const url = await freshDocumentUrl(doc, async () => (await refetch()).data as VaultDoc[] | undefined);
      if (!url) throw new Error("This document's link isn't available right now.");
      await Linking.openURL(url);
    } catch (err: any) {
      Alert.alert("Couldn't open the document", err?.message || "Please try again.");
    } finally {
      setOpening(null);
    }
  };

  return <View style={[styles.screen, { paddingTop: insets.top }]}>
    <FlatList
      data={documents}
      keyExtractor={(doc) => doc.id}
      contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}
      refreshControl={<RefreshControl refreshing={refresh.refreshing} onRefresh={refresh.onRefresh} />}
      onEndReached={loadMore}
      onEndReachedThreshold={0.5}
      ListHeaderComponent={<>
        <FlowHeader insetHandled />
        <ThemedText accessibilityRole="header" style={styles.title}>Documents</ThemedText>
        <ThemedText style={styles.summary}>Documents your dental team shares with you, stored encrypted.</ThemedText>
        <View style={styles.security}>
          <AppIcon name="lock" size={16} color={colors.secondaryLabel} />
          <ThemedText style={[styles.muted, styles.flex]}>All downloads are streamed securely via encrypted, time-limited signed access.</ThemedText>
        </View>
        {isError && <View style={styles.notice}>
          <ThemedText accessibilityRole="alert" style={styles.muted}>
            {loaded ? "We couldn’t refresh your documents. Showing the last update." : "Could not load your documents. Please try again."}
          </ThemedText>
          <Pressable accessibilityRole="button" accessibilityLabel="Try again" onPress={() => refetch()} style={styles.linkTarget}>
            <ThemedText style={styles.link}>Try again</ThemedText>
          </Pressable>
        </View>}
        {documents.length > 0 && <View style={styles.listHeading}>
          <ThemedText style={styles.muted}>Newest first</ThemedText>
          <ThemedText style={styles.muted}>{documents.length}{hasNextPage ? "+" : ""} {documents.length === 1 ? "document" : "documents"}</ThemedText>
        </View>}
      </>}
      renderItem={({ item: doc }) => {
        const available = documentUrl(doc) !== null;
        const busy = opening === doc.id;
        return <Pressable accessibilityRole="button"
          accessibilityLabel={available ? `Download ${doc.title}` : `${doc.title}, download not available`}
          accessibilityState={{ disabled: !available || busy, busy }}
          disabled={!available || busy}
          onPress={() => open(doc)}
          style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
          <View style={styles.rowIcon}><AppIcon name={DOC_ICON[doc.docType || doc.type || ""] ?? "fileText"} size={24} color={colors.ink} /></View>
          <View style={styles.flex}>
            <ThemedText style={styles.rowTitle}>{doc.title}</ThemedText>
            <ThemedText style={styles.muted}>{available ? docMeta(doc) : `${docMeta(doc)} · Not available to download`}</ThemedText>
          </View>
          {available && <AppIcon name="download" size={20} color={busy ? colors.tertiaryLabel : colors.ink} />}
        </Pressable>;
      }}
      ListEmptyComponent={isLoading && !loaded
        ? <View accessibilityLabel="Loading documents" style={styles.loading}>
            {[0, 1, 2].map((k) => <View key={k} style={styles.skeletonRow}>
              <Skeleton width={48} height={48} borderRadius={24} />
              <View style={styles.flex}><Skeleton width="60%" height={18} /><Skeleton width="40%" height={14} /></View>
            </View>)}
          </View>
        : loaded
          ? <View style={styles.empty}>
              <EmptyState illustration="documents" heading="No documents yet" body="Documents your dental team shares with you will appear here." icon="fileText" />
            </View>
          : null}
      ListFooterComponent={<>
        {isFetchingNextPage && <Skeleton height={64} borderRadius={16} />}
        {hasNextPage && !isFetchingNextPage && <Button title="Load more documents" variant="ghost" onPress={loadMore} />}
      </>}
    />
  </View>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: spacing.gutter },
  title: { fontSize: 32, lineHeight: 38, letterSpacing: -0.8, fontWeight: "600", marginTop: 16 },
  summary: { fontSize: 16, lineHeight: 24, color: colors.secondaryLabel, marginTop: 8 },
  // Wise "Statements and reports" (Mobbin c89141f7) has no panel between the title
  // and the list: the security note is a quiet inline line, not a grey card
  security: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 12 },
  notice: { gap: 4, marginTop: 16 },
  linkTarget: { minHeight: 44, justifyContent: "center", alignSelf: "flex-start" },
  link: { color: colors.ink, fontSize: 14, lineHeight: 20, fontWeight: "600", textDecorationLine: "underline" },
  listHeading: { flexDirection: "row", justifyContent: "space-between", marginTop: 24, borderBottomWidth: 1, borderBottomColor: colors.separator, paddingBottom: 10 },
  row: { flexDirection: "row", alignItems: "center", gap: 16, minHeight: 72, paddingVertical: 12 },
  rowIcon: { width: 48, height: 48, borderRadius: 24, borderWidth: 1, borderColor: "#D6D6D3", alignItems: "center", justifyContent: "center" },
  flex: { flex: 1, gap: 2 },
  rowTitle: { fontSize: 16, lineHeight: 22, fontWeight: "600", color: colors.label },
  muted: { fontSize: 14, lineHeight: 20, color: colors.secondaryLabel },
  loading: { gap: 24, marginTop: 32 },
  skeletonRow: { flexDirection: "row", gap: 16, alignItems: "center" },
  empty: { marginTop: 32 },
  pressed: { opacity: 0.7 },
});
