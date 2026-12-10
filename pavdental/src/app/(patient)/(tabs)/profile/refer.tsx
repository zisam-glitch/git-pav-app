import { ukDateLabel } from "@/features/booking/uk-time";
import { useEffect, useState } from "react";
import { useFonts } from "expo-font";
import { Clipboard, Pressable, View, StyleSheet, Share } from "react-native";
import { ThemedText, Card, Button, Badge, Illustration, QueryState, FormFrame, FormSection } from "@/components";
import { colors, radius, spacing } from "@/theme";
import {
  useReferrals,
  formatPounds,
  referralShareMessage,
  type ReferralSummary,
} from "@/features/referrals/referrals-api";

// Refer-a-friend (D-03). Rules as the owner set them: a friend enters this
// code when they sign up; after their first completed visit over £150 you get
// a voucher, which the practice takes off your next bill.

const dateLabel = (iso: string | null) =>
  iso ? ukDateLabel(new Date(iso), { day: "numeric", month: "short", year: "numeric" }) : "";

export default function ReferScreen() {
  const query = useReferrals();
  // Wise's invite page sets the offer in its heavy display face, as Home does.
  const [displayFontLoaded] = useFonts({ WiseHeavy: require("../../../../../assets/wise-sans-heavy.ttf") });
  const [copied, setCopied] = useState(false);
  const shareCode = query.data?.code;

  const copyCode = (code: string) => {
    // Core Clipboard is deprecated in favour of a native module the app
    // doesn't ship yet; it still works and needs no new dependency.
    Clipboard.setString(code);
    setCopied(true);
  };

  // "Copied" reverts after two seconds; cleared if the screen closes first.
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  return (
    <FormFrame
      title="Refer a friend"
      footer={
        shareCode ? (
          <Button
            title="Share your code"
            size="lg"
            onPress={() => Share.share({ message: referralShareMessage(shareCode) }).catch(() => {})}
          />
        ) : undefined
      }
    >
      <QueryState
        isLoading={query.isLoading}
        isError={query.isError}
        error={query.error}
        data={query.data}
        isEmpty={() => false}
        onRetry={() => query.refetch()}
        skeletonCount={2}
      >
        {(data: ReferralSummary) => (
          <View style={styles.stack}>
            {/* Wise invite: a forest panel holding the code in an outlined
                field with a Copy pill, then the art and the offer on white. */}
            <View style={styles.panel}>
              <ThemedText style={styles.panelLabel}>Your code</ThemedText>
              <View style={styles.codeField}>
                <ThemedText style={styles.panelCode} selectable numberOfLines={1} accessibilityLabel={`Your code is ${data.code.split("").join(" ")}`}>
                  {data.code}
                </ThemedText>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Copy your code"
                  hitSlop={6}
                  onPress={() => copyCode(data.code)}
                  style={({ pressed }) => [styles.copyPill, pressed && styles.pressed]}
                >
                  <ThemedText style={styles.copyText}>{copied ? "Copied" : "Copy"}</ThemedText>
                </Pressable>
              </View>
            </View>

            {/* Wise "Share Wise" (Mobbin fc9b17c2): art, then the offer as a
                centred display heading over a centred lede. */}
            <View style={styles.offer}>
              <Illustration name="referFriend" size={160} />
              <ThemedText
                accessibilityRole="header"
                style={[styles.offerHeading, displayFontLoaded && styles.displayFace]}
              >
                {`GET ${formatPounds(data.voucherPence)} OFF YOUR NEXT BILL`}
              </ThemedText>
              <ThemedText variant="subhead" style={[styles.muted, styles.offerText]}>
                When a friend signs up with this code and has a visit over {formatPounds(data.minVisitPence)}, you get{" "}
                {formatPounds(data.voucherPence)} off your next bill at the practice.
              </ThemedText>
            </View>

            <Card style={styles.card}>
              <ThemedText accessibilityRole="header" style={styles.sectionTitle}>How it works</ThemedText>
              <ThemedText variant="subhead" style={styles.muted}>
                1. Your friend enters your code when they create their account.
              </ThemedText>
              <ThemedText variant="subhead" style={styles.muted}>
                2. Once their first visit over {formatPounds(data.minVisitPence)} is complete, your voucher appears here.
              </ThemedText>
              <ThemedText variant="subhead" style={styles.muted}>
                3. Show the voucher code at the practice and we take {formatPounds(data.voucherPence)} off your bill.
              </ThemedText>
              <ThemedText variant="caption" style={styles.muted}>
                One voucher per friend. We never tell you who used your code or what treatment they had.
              </ThemedText>
            </Card>

            <FormSection title="Your vouchers">
              {data.vouchers.length === 0 ? (
                <Card style={styles.card}>
                  <ThemedText variant="subhead" style={styles.muted}>
                    {data.friendsJoined === 0
                      ? "No one has signed up with your code yet."
                      : `${data.friendsJoined} ${data.friendsJoined === 1 ? "friend has" : "friends have"} signed up with your code. Your voucher appears after their first qualifying visit.`}
                  </ThemedText>
                </Card>
              ) : (
                data.vouchers.map((v) => (
                  <Card key={v.voucherCode} style={styles.card}>
                    <View style={styles.row}>
                      <ThemedText variant="headline">{formatPounds(v.amountPence)} off your bill</ThemedText>
                      <Badge variant={v.usedAt ? "default" : "success"} label={v.usedAt ? "Used" : "Ready to use"} />
                    </View>
                    <ThemedText variant="title" style={styles.code} selectable>
                      {v.voucherCode}
                    </ThemedText>
                    <ThemedText variant="caption" style={styles.muted}>
                      {v.usedAt ? `Used ${dateLabel(v.usedAt)}` : `Earned ${dateLabel(v.issuedAt)}. Show this code at the practice.`}
                    </ThemedText>
                  </Card>
                ))
              )}
            </FormSection>
          </View>
        )}
      </QueryState>
    </FormFrame>
  );
}

const styles = StyleSheet.create({
  sectionTitle: {
    color: colors.label,
    fontSize: 22,
    lineHeight: 28,
    letterSpacing: -0.3,
    fontWeight: "600",
  },
  card: {
    gap: spacing.sm,
    backgroundColor: "transparent",
    borderRadius: 0,
    padding: 0,
  },
  code: {
    color: colors.label,
    letterSpacing: 2,
  },
  muted: {
    color: colors.secondaryLabel,
  },
  row: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
  },
  stack: {
    gap: spacing.md,
    marginTop: 24,
  },
  panel: {
    backgroundColor: colors.ink,
    borderRadius: radius.xl,
    gap: spacing.xs,
    padding: spacing.lg,
  },
  panelLabel: { color: colors.onInk, fontSize: 14, fontWeight: "600", lineHeight: 20 },
  codeField: {
    alignItems: "center",
    borderColor: colors.accentSubtle,
    borderRadius: radius.sm,
    borderWidth: 1,
    flexDirection: "row",
    gap: spacing.sm,
    minHeight: 48,
    paddingLeft: spacing.sm,
    paddingRight: spacing.xxs + 2,
    paddingVertical: spacing.xxs + 2,
  },
  panelCode: { color: colors.accent, flex: 1, fontSize: 20, fontWeight: "600", letterSpacing: 2, lineHeight: 28 },
  copyPill: {
    alignItems: "center",
    backgroundColor: colors.accent,
    borderRadius: radius.full,
    justifyContent: "center",
    minHeight: 36,
    paddingHorizontal: spacing.md,
  },
  copyText: { color: colors.onAccent, fontSize: 14, fontWeight: "600", lineHeight: 20 },
  pressed: { opacity: 0.7 },
  offer: {
    alignItems: "center",
    gap: spacing.md,
    paddingVertical: spacing.xs,
  },
  offerText: { textAlign: "center" },
  offerHeading: {
    color: colors.label,
    fontSize: 34,
    fontWeight: "700",
    letterSpacing: -0.5,
    lineHeight: 36,
    textAlign: "center",
  },
  displayFace: { fontFamily: "WiseHeavy", fontWeight: "normal" },
});
