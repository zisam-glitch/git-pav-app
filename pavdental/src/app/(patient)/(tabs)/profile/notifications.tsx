import { useState, useEffect, type ReactNode } from "react";
import { Alert, StyleSheet, View } from "react-native";
import * as Haptics from "expo-haptics";
import { AppIcon, FormFrame, FormLoadError, FormLoading, ThemedText } from "@/components";
import { ToggleSwitch } from "@/components/settings/ToggleSwitch";
import {
  useNotificationPreferences,
  useUpdateNotificationPreferences,
  useNotificationPermissions,
} from "@/features/notifications/notification-hooks";
import { colors, spacing } from "@/theme";

// Wise "Notifications" settings (Mobbin 60e825e3): a lede under the title,
// then each group as a grey 14pt caption over a full-width hairline with
// switch rows below (48pt outlined circle, 24pt icon), not large headings.
function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.group}>
      <View style={styles.caption}>
        <ThemedText variant="overline" accessibilityRole="header">{title}</ThemedText>
      </View>
      {children}
    </View>
  );
}

export default function NotificationsScreen() {
  const { data: prefs, isLoading, isError, refetch } = useNotificationPreferences();
  const updatePrefs = useUpdateNotificationPreferences();
  const { requestPermissions, permissions } = useNotificationPermissions();

  // Local state initialized with prefs
  const [pushEnabled, setPushEnabled] = useState(prefs?.pushEnabled ?? true);
  const [emailEnabled, setEmailEnabled] = useState(prefs?.emailEnabled ?? true);
  const [smsEnabled, setSmsEnabled] = useState(prefs?.smsEnabled ?? true);
  const [appointmentReminders, setAppointmentReminders] = useState(prefs?.appointmentReminders ?? true);
  const [appointmentConfirmations, setAppointmentConfirmations] = useState(prefs?.appointmentConfirmations ?? true);
  const [marketingUpdates, setMarketingUpdates] = useState(prefs?.marketingUpdates ?? false);

  useEffect(() => {
    if (!prefs) return;
    if (typeof prefs.pushEnabled === "boolean") setPushEnabled(prefs.pushEnabled);
    if (typeof prefs.emailEnabled === "boolean") setEmailEnabled(prefs.emailEnabled);
    if (typeof prefs.smsEnabled === "boolean") setSmsEnabled(prefs.smsEnabled);
    if (typeof prefs.appointmentReminders === "boolean") {
      setAppointmentReminders(prefs.appointmentReminders);
    }
    if (typeof prefs.appointmentConfirmations === "boolean") {
      setAppointmentConfirmations(prefs.appointmentConfirmations);
    }
    if (typeof prefs.marketingUpdates === "boolean") {
      setMarketingUpdates(prefs.marketingUpdates);
    }
  }, [prefs]);

  const handleTogglePush = async (value: boolean) => {
    if (value && !permissions.granted) {
      const granted = await requestPermissions?.();
      if (!granted) {
        Alert.alert(
          "Permission Required",
          "Please enable notification permissions for Pav Dental in your device settings."
        );
        return;
      }
    }
    setPushEnabled(value);
    savePreference({ pushEnabled: value });
  };

  const handleTogglePushStub = (_value: boolean) => {
    // No-op for disabled toggle
  };

  // Disable push toggle if notifications are not available (Expo Go)
  const isPushAvailable = requestPermissions !== undefined;

  const savePreference = (updated: Record<string, boolean>) => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch {
      // optional
    }
    updatePrefs.mutate({
      pushEnabled,
      emailEnabled,
      smsEnabled,
      appointmentReminders,
      appointmentConfirmations,
      marketingUpdates,
      ...updated,
    }, {
      // The switch is put back to what was saved; say so instead of leaving it
      // looking as if the change worked.
      onError: () => Alert.alert("Couldn't save that change", "Your notification settings are back to what was saved. Please try again."),
    });
  };

  if (isLoading) {
    return <FormFrame title="Notification preferences"><FormLoading label="Loading your notification settings" /></FormFrame>;
  }

  if (isError && prefs === undefined) {
    return (
      <FormFrame title="Notification preferences">
        <FormLoadError message="We couldn't load your notification settings. Check your connection and try again." onRetry={() => refetch()} />
      </FormFrame>
    );
  }

  return (
    <FormFrame
      title="Notification preferences"
      summary="Choose how we keep you updated about your visits."
    >
      {/* Channels */}
      <Group title="Delivery channels">
        <ToggleSwitch
          label="Push notifications"
          description={!isPushAvailable ? "Not available in Expo Go - requires development build" : "Instant alerts for booking changes and arrival updates"}
          value={pushEnabled}
          onValueChange={isPushAvailable ? handleTogglePush : handleTogglePushStub}
          disabled={!isPushAvailable}
          icon={<AppIcon name="smartphone" size={24} color={colors.label} />}
        />

        <ToggleSwitch
          label="Email notifications"
          description="Booking confirmations, changes and reminders"
          value={emailEnabled}
          onValueChange={(val) => {
            setEmailEnabled(val);
            savePreference({ emailEnabled: val });
          }}
          icon={<AppIcon name="mail" size={24} color={colors.label} />}
        />

        {/* No SMS switch until text messages are built: a switch that does nothing is not shown. */}
      </Group>

      {/* Appointment & Clinical Alerts */}
      <Group title="Appointments & clinical">
        <ToggleSwitch
          label="Appointment reminders"
          description="Receive notifications 24 hours and 2 hours before your slot"
          value={appointmentReminders}
          onValueChange={(val) => {
            setAppointmentReminders(val);
            savePreference({ appointmentReminders: val });
          }}
          icon={<AppIcon name="clock" size={24} color={colors.label} />}
        />

        <ToggleSwitch
          label="Appointment confirmations"
          description="Immediate confirmations when new bookings or deposits succeed"
          value={appointmentConfirmations}
          onValueChange={(val) => {
            setAppointmentConfirmations(val);
            savePreference({ appointmentConfirmations: val });
          }}
          icon={<AppIcon name="calendarCheck" size={24} color={colors.label} />}
        />
      </Group>

      {/* Preferences & Marketing */}
      <Group title="Marketing & updates">
        <ToggleSwitch
          label="Oral health tips & promotions"
          description="Occasional updates on dental hygiene products & whitening"
          value={marketingUpdates}
          onValueChange={(val) => {
            setMarketingUpdates(val);
            savePreference({ marketingUpdates: val });
          }}
          icon={<AppIcon name="sparkle" size={24} color={colors.label} />}
        />
      </Group>
    </FormFrame>
  );
}


const styles = StyleSheet.create({
  group: { marginTop: spacing.lg },
  caption: {
    borderBottomColor: colors.separator,
    borderBottomWidth: StyleSheet.hairlineWidth,
    marginBottom: spacing.xxs,
    paddingBottom: spacing.xs,
  },
});
