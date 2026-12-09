import { Stack } from "expo-router";
import { stackScreenOptions } from "@/components";
import { useProtectedScreen } from "@/features/screen-security/screen-security";

export default function RecordsLayout() {
  // D-14: no screenshots or screen recording of medical records.
  useProtectedScreen("patient-records");
  return (
    <Stack
      screenOptions={stackScreenOptions}
    >
      <Stack.Screen name="odontogram" options={{ title: "Dental odontogram", headerShown: false }} />
      <Stack.Screen name="plans" options={{ title: "Treatment plans", headerShown: false }} />
      <Stack.Screen name="plans/[id]" options={{ title: "Plan details", headerShown: false }} />
      <Stack.Screen name="prescriptions" options={{ title: "Prescriptions", headerShown: false }} />
      <Stack.Screen name="prescriptions/[id]" options={{ title: "Prescription details", headerShown: false }} />
      <Stack.Screen name="vault" options={{ title: "Documents", headerShown: false }} />
      <Stack.Screen name="financing" options={{ title: "Payment plans", headerShown: false }} />
      <Stack.Screen name="insights" options={{ title: "Oral health activity", headerShown: false }} />
    </Stack>
  );
}

