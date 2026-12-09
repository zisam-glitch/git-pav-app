import { View, StyleSheet } from "react-native";
import { Tabs } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, type } from "@/theme";
import { AppIcon, ThemedText, type AppIconName } from "@/components";
import { useMessageThreads } from "@/features/hooks/use-dental-api";
import { unreadThreadCount } from "@/features/messages/thread";

// Four patient destinations. Profile stays available from the existing home header.
// Wise reference: outline glyphs in both states; forest ink and a bold label
// identify the current destination without changing its silhouette.

function TabIcon({ name, focused }: { name: AppIconName; focused: boolean }) {
  const color = focused ? colors.ink : colors.inputUnderline;
  return (
    <View style={styles.iconWrap} accessible={false}>
      {/* The supplied house has 18-unit ink bounds: 28pt gives a 21pt visible glyph. */}
      <AppIcon name={name} size={name === "home" ? 28 : 24} color={color} variant="Linear" />
    </View>
  );
}

function tabLabel(text: string) {
  function TabLabel({ focused }: { focused: boolean }) {
    return (
      <ThemedText
        variant="micro"
        style={[styles.tabLabel, focused ? styles.tabLabelActive : styles.tabLabelIdle]}
      >
        {text}
      </ThemedText>
    );
  }
  return TabLabel;
}

// Built once, so a re-render of the tab bar (the unread poll) doesn't remount the labels.
const LABELS = {
  home: tabLabel("Home"),
  bookings: tabLabel("Bookings"),
  records: tabLabel("Records"),
  messages: tabLabel("Messages"),
};

export default function PatientTabsLayout() {
  const insets = useSafeAreaInsets();
  // The Messages tab shows how many conversations have something new (V54).
  const { data: threads } = useMessageThreads();
  const unread = unreadThreadCount(threads);
  return (
    <Tabs
      screenOptions={{
        headerShown: true,
        headerStyle: {
          backgroundColor: colors.background,
        },
        headerTitleAlign: "left",
        headerTitleStyle: {
          ...type.largeTitle,
        },
        headerShadowVisible: false,
        sceneStyle: { backgroundColor: colors.background },
        tabBarStyle: {
          backgroundColor: colors.tabBar,
          borderTopWidth: 1,
          borderTopColor: colors.separator,
          elevation: 0,
          // Wise: 101pt total on a device with a 34pt bottom safe area.
          height: 67 + insets.bottom,
          paddingTop: 8,
          paddingBottom: insets.bottom + 1,
          paddingHorizontal: Math.max(6, insets.left, insets.right),
        },
        tabBarActiveTintColor: colors.ink,
        tabBarInactiveTintColor: colors.inputUnderline,
        tabBarLabelPosition: "below-icon",
      }}
    >
      <Tabs.Screen
        name="home"
        options={{
          title: "Home",
          // Home draws its own top bar (avatar, perks, notifications), as in the reference
          headerShown: false,
          tabBarLabel: LABELS.home,
          tabBarIcon: ({ focused }) => <TabIcon name="home" focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="appointments"
        options={{
          title: "Bookings",
          headerShown: false,
          tabBarLabel: LABELS.bookings,
          tabBarIcon: ({ focused }) => <TabIcon name="calendar" focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="records"
        options={{
          title: "Dental records",
          // Records draws its own large title, aligned with Bookings.
          headerShown: false,
          tabBarLabel: LABELS.records,
          tabBarIcon: ({ focused }) => <TabIcon name="records" focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="messages"
        options={{
          title: "Messages",
          // Messages draws its own header, aligned with Bookings.
          headerShown: false,
          tabBarLabel: LABELS.messages,
          tabBarBadge: unread > 0 ? unread : undefined,
          tabBarIcon: ({ focused }) => <TabIcon name="message" focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: "Profile & settings",
          // Keep the route and top profile shortcut; remove the duplicate tab.
          href: null,
          headerShown: false,
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  iconWrap: {
    top: -1,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 28,
    minWidth: 44,
  },
  tabLabel: {
    top: -1,
    marginTop: 8,
    fontSize: 12,
    lineHeight: 16,
  },
  tabLabelActive: {
    color: colors.ink,
    fontWeight: "700",
  },
  tabLabelIdle: {
    // Slightly darker than the idle glyph to keep small text readable.
    color: "#737573",
    fontWeight: "400",
  },
});
