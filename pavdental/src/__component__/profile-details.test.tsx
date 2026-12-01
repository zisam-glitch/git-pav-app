import { act, fireEvent, screen } from "@testing-library/react-native";
import { Alert } from "react-native";
import { renderScreen } from "./test-utils";
import EmergencyContactScreen from "@/app/(patient)/(tabs)/profile/emergency-contact";
import PersonalInfoScreen from "@/app/(patient)/(tabs)/profile/personal-info";
import MedicalHistoryScreen from "@/app/(patient)/(tabs)/profile/medical-history";
import { ukPostcode } from "@/features/account/uk-postcode";
import { emergencyContactFromProfile } from "@/features/account/emergency-contact";

jest.mock("expo-router", () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: jest.fn() }),
  router: { back: jest.fn() },
}));
jest.mock("expo-haptics", () => ({ notificationAsync: jest.fn(), NotificationFeedbackType: { Success: "s", Error: "e" } }));
jest.mock("@/features/auth/auth-store", () => ({ useCurrentUser: () => ({ id: "u1", email: "patient@example.test", emailVerified: true }) }));
jest.mock("@/features/screen-security/screen-security", () => ({ useProtectedScreen: jest.fn() }));
const mockRequestPhoneChange = jest.fn();
jest.mock("@/features/account/account-api", () => ({
  accountApi: { requestPhoneChange: (...a: unknown[]) => mockRequestPhoneChange(...a), verifyPhoneChange: jest.fn() },
}));

const mockProfile = jest.fn();
const mockSave = jest.fn();
jest.mock("@/features/hooks/use-dental-api", () => ({
  usePatientProfile: () => mockProfile(),
  useUpdateProfileMutation: () => ({ mutateAsync: (...a: unknown[]) => mockSave(...a), isPending: false }),
}));

const profile = {
  firstName: "Alex", lastName: "Example", email: "patient@example.test", phone: "+44 7700 900123", dob: "1990-01-01", gender: "prefer_not_to_say",
  address: { line1: "1 Example Street", line2: null, city: "London", postcode: "SW1A 1AA" },
  emergencyContact: { name: "Sam Example", phone: "+44 7700 900456", relationship: null, alternativePhone: null },
  medicalHistory: { hasAllergies: false, allergies: [], allergyDetails: "", isTakingMedications: false, medications: [], medicationDetails: "", conditions: [], gpSurgery: "Example Practice", notes: "" },
};
const loaded = (data: unknown) => ({ data, isLoading: false, error: null, refetch: jest.fn() });

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(Alert, "alert").mockImplementation(() => {});
  mockSave.mockResolvedValue({});
});

describe("Emergency contact", () => {
  it("doesn't claim a relationship that was never saved, and asks for one", async () => {
    mockProfile.mockReturnValue(loaded(profile));
    renderScreen(<EmergencyContactScreen />);
    for (const rel of ["Spouse / Partner", "Friend"]) expect(screen.getByRole("radio", { name: rel })).not.toBeChecked();
    fireEvent.changeText(screen.getByDisplayValue("Sam Example"), "Sam Example-Jones");
    await act(async () => { fireEvent.press(screen.getByRole("button", { name: "Save emergency contact" })); });
    expect(mockSave).not.toHaveBeenCalled();
    expect(screen.getByText("Choose how you know this person")).toBeOnTheScreen();
  });

  it("saves the relationship and alternative phone in the fields the server takes", async () => {
    mockProfile.mockReturnValue(loaded(profile));
    renderScreen(<EmergencyContactScreen />);
    fireEvent.press(screen.getByRole("radio", { name: "Friend" }));
    await act(async () => { fireEvent.press(screen.getByRole("button", { name: "Save emergency contact" })); });
    expect(mockSave).toHaveBeenCalledWith({
      emergencyContactName: "Sam Example",
      emergencyContactPhone: "+44 7700 900456",
      emergencyContactRelationship: "Friend",
      emergencyContactAlternativePhone: null,
    });
    expect(Alert.alert).toHaveBeenCalledWith("Saved", "Emergency contact details updated.", expect.anything());
  });

  it("shows a saved relationship and ignores one it doesn't recognise", () => {
    expect(emergencyContactFromProfile({ emergencyContact: { relationship: "Sibling" } }).relationship).toBe("Sibling");
    expect(emergencyContactFromProfile({ emergencyContact: { relationship: "Neighbour" } }).relationship).toBeUndefined();
    expect(emergencyContactFromProfile(undefined)).toEqual({ name: "", phone: "", relationship: undefined, alternativePhone: "" });
  });
});

describe("Personal information", () => {
  it("sends the postcode with the space the server requires", async () => {
    mockProfile.mockReturnValue(loaded(profile));
    renderScreen(<PersonalInfoScreen />);
    fireEvent.changeText(screen.getByDisplayValue("SW1A 1AA"), "sw1a2aa");
    await act(async () => { fireEvent.press(screen.getByRole("button", { name: "Save changes" })); });
    expect(mockSave).toHaveBeenCalledWith(expect.objectContaining({ postcode: "SW1A 2AA", phone: "+44 7700 900123" }));
    expect(mockRequestPhoneChange).not.toHaveBeenCalled();
  });

  it("offers Try again when the profile can't load", () => {
    const failed = { data: undefined, isLoading: false, error: new Error("offline"), refetch: jest.fn() };
    mockProfile.mockReturnValue(failed);
    renderScreen(<PersonalInfoScreen />);
    expect(screen.getByRole("alert")).toHaveTextContent(/Failed to load your profile/);
    fireEvent.press(screen.getByRole("button", { name: "Try again" }));
    expect(failed.refetch).toHaveBeenCalled();
  });

  it("normalises UK postcodes", () => {
    expect(ukPostcode("sw1a1aa")).toBe("SW1A 1AA");
    expect(ukPostcode(" M1  1AE ")).toBe("M1 1AE");
    expect(ukPostcode("B33 8TH")).toBe("B33 8TH");
  });
});

describe("Medical history", () => {
  it("shows a loading placeholder under the title, then the saved answers", () => {
    mockProfile.mockReturnValue({ data: undefined, isLoading: true, error: null, refetch: jest.fn() });
    const view = renderScreen(<MedicalHistoryScreen />);
    expect(screen.getByLabelText("Loading medical history")).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Medical history" })).toBeOnTheScreen();
    view.unmount();
    mockProfile.mockReturnValue(loaded(profile));
    renderScreen(<MedicalHistoryScreen />);
    expect(screen.getByDisplayValue("Example Practice")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Save medical history" })).toBeOnTheScreen();
  });
});
