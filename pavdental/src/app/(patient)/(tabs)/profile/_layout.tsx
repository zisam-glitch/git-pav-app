import { useEffect } from "react";
import { useCurrentUser } from "@/features/auth/auth-store";
import { useHomeActionProgressStore, type OptionalHomeActionId } from "@/features/onboarding/home-action-progress";
import { Stack, useSegments } from "expo-router";
import { stackScreenOptions } from "@/components";

export default function ProfileSubLayout() {
  const userId = useCurrentUser()?.id;
  const segments = useSegments() as readonly string[];
  const route = segments[segments.length - 1];
  useEffect(() => {
    const pages: Partial<Record<string, OptionalHomeActionId>> = { 'emergency-contact': 'emergency', notifications: 'notifications', dependants: 'child', 'payment-methods': 'payment' };
    const item = pages[route];
    if (userId && segments.includes('profile') && item) useHomeActionProgressStore.getState().openItem(userId, item);
  }, [userId, route, segments]);
  return (
    <Stack
      screenOptions={stackScreenOptions}
    >
      <Stack.Screen
        name="index"
        options={{
          headerShown: false,
        }}
      />
      <Stack.Screen
        name="personal-info"
        options={{
          title: "Personal information",
          // Draws its own back circle and large title (form-frame.tsx).
          headerShown: false,
        }}
      />
      <Stack.Screen
        name="medical-history"
        options={{
          title: "Medical history",
          // Draws its own back circle and large title (form-frame.tsx).
          headerShown: false,
        }}
      />
      <Stack.Screen
        name="emergency-contact"
        options={{
          title: "Emergency contact",
          // Draws its own back circle and large title (form-frame.tsx).
          headerShown: false,
        }}
      />
      <Stack.Screen
        name="security"
        options={{
          title: "Security & privacy",
          headerShown: false,
        }}
      />
      <Stack.Screen
        name="sessions"
        options={{
          title: "Active sessions",
          headerShown: false,
        }}
      />
      <Stack.Screen
        name="consent"
        options={{
          title: "Privacy and consent",
          headerShown: false,
        }}
      />
      <Stack.Screen
        name="notifications"
        options={{
          title: "Notification preferences",
          headerShown: false,
        }}
      />
      <Stack.Screen
        name="payment-methods"
        options={{
          title: "Payment methods",
          headerShown: false,
        }}
      />
      <Stack.Screen
        name="refer"
        options={{
          title: "Refer a friend",
          headerShown: false,
        }}
      />
      <Stack.Screen
        name="dependants"
        options={{
          title: "Dependants & family",
          headerShown: false,
        }}
      />
      <Stack.Screen
        name="delete-account"
        options={{
          title: "Delete account",
          headerShown: false,
        }}
      />
    </Stack>
  );
}

