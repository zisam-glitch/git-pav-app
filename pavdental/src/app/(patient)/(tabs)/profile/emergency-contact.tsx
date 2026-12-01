import { Alert } from "react-native";
import { useRouter } from "expo-router";
import * as Haptics from "expo-haptics";
import { FormFrame, FormLoadError, FormLoading } from "@/components";
import { useCurrentUser } from "@/features/auth/auth-store";
import { usePatientProfile, useUpdateProfileMutation } from "@/features/hooks/use-dental-api";
import { EmergencyContactForm, EmergencyContactFormData } from "@/components/forms/EmergencyContactForm";
import { emergencyContactFromProfile, emergencyContactPayload } from "@/features/account/emergency-contact";

export default function EmergencyContactScreen() {
  const router = useRouter();
  const user = useCurrentUser();
  const userId = user?.id || "";

  const { data: profile, isLoading: isLoadingProfile, error: profileError, refetch } = usePatientProfile(userId);
  const updateProfile = useUpdateProfileMutation(userId);

  const handleSubmit = async (formData: EmergencyContactFormData) => {
    try {
      await updateProfile.mutateAsync(emergencyContactPayload(formData));

      try {
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } catch {
        // Haptics optional
      }

      Alert.alert("Saved", "Emergency contact details updated.", [
        { text: "OK", onPress: () => router.back() },
      ]);
    } catch (error: unknown) {
      try {
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      } catch {
        // Haptics optional
      }
      Alert.alert("Error", (error instanceof Error && error.message) || "Failed to update emergency contact.");
    }
  };

  if (isLoadingProfile) {
    return <FormFrame title="Emergency contact"><FormLoading label="Loading emergency contact" /></FormFrame>;
  }

  if (profileError) {
    return (
      <FormFrame title="Emergency contact">
        <FormLoadError message="Unable to load emergency contact details." onRetry={() => refetch()} />
      </FormFrame>
    );
  }

  return (
    <EmergencyContactForm
      initialData={emergencyContactFromProfile(profile)}
      onSubmit={handleSubmit}
      isLoading={updateProfile.isPending}
    />
  );
}
