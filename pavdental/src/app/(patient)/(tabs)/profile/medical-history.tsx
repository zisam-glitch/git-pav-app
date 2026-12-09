import { Alert } from "react-native";
import { useRouter } from "expo-router";
import * as Haptics from "expo-haptics";
import { FormFrame, FormLoadError, FormLoading } from "@/components";
import { useCurrentUser } from "@/features/auth/auth-store";
import { usePatientProfile, useUpdateProfileMutation } from "@/features/hooks/use-dental-api";
import { MedicalHistoryForm, MedicalHistoryFormData } from "@/components/forms/MedicalHistoryForm";
import { useProtectedScreen } from "@/features/screen-security/screen-security";

export default function MedicalHistoryScreen() {
  useProtectedScreen("medical-history");
  const router = useRouter();
  const user = useCurrentUser();
  const userId = user?.id || "";

  const { data: profile, isLoading: isLoadingProfile, error: profileError, refetch } = usePatientProfile(userId);
  const updateProfile = useUpdateProfileMutation(userId);

  const handleSubmit = async (formData: MedicalHistoryFormData) => {
    try {
      await updateProfile.mutateAsync({
        medicalHistory: formData,
      });

      try {
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } catch {
        // Haptics optional
      }

      Alert.alert("Medical Records Updated", "Your medical history and clinical precautions have been safely recorded.", [
        { text: "Done", onPress: () => router.back() },
      ]);
    } catch (error: unknown) {
      try {
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      } catch {
        // Haptics optional
      }
      Alert.alert("Error", (error instanceof Error && error.message) || "Failed to update medical history. Please try again.");
    }
  };

  if (isLoadingProfile) {
    return <FormFrame title="Medical history"><FormLoading label="Loading medical history" /></FormFrame>;
  }

  if (profileError) {
    return (
      <FormFrame title="Medical history">
        <FormLoadError message="Unable to load clinical records. Please try again." onRetry={() => refetch()} />
      </FormFrame>
    );
  }

  const savedHistory = (profile?.medicalHistory as Partial<MedicalHistoryFormData>) || {};

  return (
    <MedicalHistoryForm
      initialData={savedHistory}
      onSubmit={handleSubmit}
      isLoading={updateProfile.isPending}
    />
  );
}
