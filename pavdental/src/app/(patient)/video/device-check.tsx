import { useState, useEffect } from "react";
import { View, StyleSheet, ScrollView } from "react-native";
import { useRouter, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import NetInfo from "@react-native-community/netinfo";
import { ThemedText, Button, Card, AppIcon, bottomSpace } from "@/components";
import { colors, spacing, radius } from "@/theme";
import { CameraCheck } from "@/features/video/camera-check";

// The call runs in the app, and the phone asks for the camera and microphone
// when it starts. All the app can honestly check here is the connection.
type Connection = "checking" | "wifi" | "cellular" | "other" | "offline";

const CONNECTION_LABEL: Record<Connection, string> = {
  checking: "Checking…",
  wifi: "Connected (Wi-Fi)",
  cellular: "Connected (mobile data)",
  other: "Connected",
  offline: "Offline",
};

export default function DeviceCheckScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { appointmentId } = useLocalSearchParams<{ appointmentId?: string }>();
  const [connection, setConnection] = useState<Connection>("checking");

  useEffect(
    () =>
      NetInfo.addEventListener((state) => {
        if (state.isConnected === null) return;
        if (!state.isConnected) return setConnection("offline");
        setConnection(state.type === "wifi" ? "wifi" : state.type === "cellular" ? "cellular" : "other");
      }),
    [],
  );

  const handleJoinWaitingRoom = () => {
    router.push({
      pathname: "/(patient)/video/waiting" as any,
      params: { appointmentId: appointmentId || "" },
    });
  };

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <ThemedText accessibilityRole="header" style={styles.title}>
            Before your video call
          </ThemedText>
          <ThemedText style={styles.lede}>
            Your call runs here in the app. When it starts, allow the camera and microphone so your dentist can see and
            hear you.
          </ThemedText>
        </View>

        <Card style={styles.card}>
          <View style={styles.checkItem}>
            <View style={styles.checkLeft}>
              <View style={styles.iconCircle}>
                <AppIcon name={connection === "offline" ? "wifiOff" : "wifi"} size={24} color={colors.label} />
              </View>
              <ThemedText variant="headline" style={styles.rowTitle}>Internet connection</ThemedText>
            </View>
            <ThemedText
              variant="footnote"
              style={connection === "offline" ? styles.badText : connection === "checking" ? styles.subtitle : styles.okText}
            >
              {CONNECTION_LABEL[connection]}
            </ThemedText>
          </View>
          {connection === "cellular" ? (
            <ThemedText variant="footnote" style={[styles.subtitle, styles.rowNote]}>
              Video uses a lot of data. Wi-Fi is better if you have it.
            </ThemedText>
          ) : null}
          {connection === "offline" ? (
            <ThemedText variant="footnote" style={[styles.subtitle, styles.rowNote]}>
              Connect to Wi-Fi or mobile data to join the call.
            </ThemedText>
          ) : null}
        </Card>

        <Card style={styles.card}>
          <CameraCheck />
        </Card>

        {/* Tips as flat Wise rows with icons, not a grey panel. */}
        <View style={styles.fallbackBox}>
          <ThemedText accessibilityRole="header" style={styles.fallbackTitle}>
            To get the most from your call
          </ThemedText>
          <View style={styles.tipRow}>
            <View style={styles.iconCircle}><AppIcon name="sun" size={24} color={colors.label} /></View>
            <ThemedText variant="body" style={styles.fallbackText}>
              Find a quiet, well-lit spot and keep your phone charged.
            </ThemedText>
          </View>
          <View style={styles.tipRow}>
            <View style={styles.iconCircle}><AppIcon name="message" size={24} color={colors.label} /></View>
            <ThemedText variant="body" style={styles.fallbackText}>
              If the video doesn't work, you can message your dentist from the waiting room.
            </ThemedText>
          </View>
        </View>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: bottomSpace(insets.bottom, spacing.md) }]}>
        <Button
          title="Enter waiting room"
          size="lg"
          disabled={connection === "offline"}
          onPress={handleJoinWaitingRoom}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: "transparent",
    borderRadius: 0,
    padding: 0,
  },
  checkItem: {
    alignItems: "center",
    flexDirection: "row",
    gap: spacing.sm,
    justifyContent: "space-between",
    minHeight: 72,
    paddingVertical: spacing.sm,
  },
  checkLeft: {
    alignItems: "center",
    flex: 1,
    flexDirection: "row",
    gap: spacing.md,
  },
  // Wise flat row: 48pt outlined circle (1px separator) with a 24pt icon, 16pt gap.
  iconCircle: {
    alignItems: "center",
    borderColor: colors.separator,
    borderRadius: radius.full,
    borderWidth: 1,
    height: 48,
    justifyContent: "center",
    width: 48,
  },
  // Wraps rather than running into the status on narrow phones.
  rowTitle: { flexShrink: 1, lineHeight: 24 },
  rowNote: { marginLeft: 48 + spacing.md },
  tipRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: spacing.md,
    minHeight: 72,
    paddingVertical: spacing.sm,
  },
  container: {
    backgroundColor: colors.background,
    flex: 1,
  },
  content: {
    gap: spacing.md,
    paddingHorizontal: spacing.gutter,
    paddingVertical: spacing.md,
    paddingBottom: spacing.xxl,
  },
  fallbackBox: {
    marginTop: spacing.md,
  },
  fallbackText: {
    color: colors.label,
    flex: 1,
  },
  // Wise section heading 22/28 semibold.
  fallbackTitle: {
    color: colors.label,
    fontSize: 22,
    fontWeight: "600",
    letterSpacing: -0.3,
    lineHeight: 28,
    marginBottom: spacing.xs,
  },
  footer: {
    backgroundColor: colors.background,
    gap: spacing.xs,
    paddingHorizontal: spacing.gutter,
    paddingVertical: spacing.sm,
  },
  header: {
    gap: spacing.xxs,
  },
  okText: {
    color: colors.success,
    fontWeight: "600",
  },
  badText: {
    color: colors.danger,
    fontWeight: "600",
  },
  subtitle: {
    color: colors.secondaryLabel,
  },
  lede: { color: colors.secondaryLabel, fontSize: 16, lineHeight: 24 },
  title: {
    color: colors.label,
    fontSize: 32,
    lineHeight: 38,
    letterSpacing: -0.8,
    fontWeight: "600",
  },
});

