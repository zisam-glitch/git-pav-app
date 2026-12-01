import { fireEvent, screen } from "@testing-library/react-native";
import { Alert } from "react-native";
import { renderScreen } from "./test-utils";
import DependantsScreen from "@/app/(patient)/(tabs)/profile/dependants";
import PaymentMethodsScreen from "@/app/(patient)/(tabs)/profile/payment-methods";
import NotificationsScreen from "@/app/(patient)/(tabs)/profile/notifications";
import DeleteAccountScreen from "@/app/(patient)/(tabs)/profile/delete-account";

jest.mock("expo-router", () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: jest.fn() }),
  router: { back: jest.fn() },
}));
jest.mock("expo-haptics", () => ({ impactAsync: jest.fn(), notificationAsync: jest.fn(), ImpactFeedbackStyle: { Light: "l" }, NotificationFeedbackType: { Success: "s", Warning: "w", Error: "e" } }));
jest.mock("@stripe/stripe-react-native", () => ({
  CardField: () => null,
  useStripe: () => ({ confirmSetupIntent: jest.fn() }),
}));
jest.mock("@tanstack/react-query", () => ({ ...jest.requireActual("@tanstack/react-query"), useQueryClient: () => ({ invalidateQueries: jest.fn() }) }));
jest.mock("@/features/account/account-api", () => ({ accountApi: {} }));

const query = (over: Record<string, unknown>) => ({ data: undefined, isLoading: false, isError: false, refetch: jest.fn(), ...over });
const mockMutation = { mutateAsync: jest.fn(), mutate: jest.fn(), isPending: false };

const mockDependants = jest.fn();
const mockMethods = jest.fn();
const mockPrefs = jest.fn();
const mockDelete = jest.fn();
jest.mock("@/features/account/account-hooks", () => ({
  useDependants: () => mockDependants(),
  useAddDependantMutation: () => mockMutation,
  useUpdateDependantMutation: () => mockMutation,
  useRemoveDependantMutation: () => mockMutation,
  usePaymentMethods: () => mockMethods(),
  useRemovePaymentMethodMutation: () => mockMutation,
  useSetDefaultPaymentMethodMutation: () => mockMutation,
  useDeleteAccountMutation: () => mockDelete(),
}));
const mockUpdatePrefs = jest.fn();
jest.mock("@/features/notifications/notification-hooks", () => ({
  useNotificationPreferences: () => mockPrefs(),
  useUpdateNotificationPreferences: () => ({ mutate: (...a: unknown[]) => mockUpdatePrefs(...a), isPending: false }),
  useNotificationPermissions: () => ({ requestPermissions: jest.fn().mockResolvedValue(true), permissions: { granted: true } }),
}));

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(Alert, "alert").mockImplementation(() => {});
  mockDelete.mockReturnValue({ mutateAsync: jest.fn(), isPending: false });
});

describe("Dependants & family", () => {
  it("doesn't say 'No linked dependants' when the list couldn't load", () => {
    const failed = query({ isError: true });
    mockDependants.mockReturnValue(failed);
    renderScreen(<DependantsScreen />);
    expect(screen.getByRole("alert")).toHaveTextContent(/couldn't load your dependants/);
    expect(screen.queryByText("No linked dependants")).toBeNull();
    fireEvent.press(screen.getByRole("button", { name: "Try again" }));
    expect(failed.refetch).toHaveBeenCalled();
  });

  it("shows a placeholder while loading, then the child", () => {
    mockDependants.mockReturnValue(query({ isLoading: true }));
    const view = renderScreen(<DependantsScreen />);
    expect(screen.getByLabelText("Loading your dependants")).toBeOnTheScreen();
    view.unmount();
    mockDependants.mockReturnValue(query({ data: [{ id: "d1", firstName: "Leo", lastName: "Example", dob: "2018-06-15", relationship: "Son", consentSigned: true }] }));
    renderScreen(<DependantsScreen />);
    expect(screen.getByText("Leo Example")).toBeOnTheScreen();
    expect(screen.getByText("Parental consent active")).toBeOnTheScreen();
  });

  it("opens the add sheet with Link profile disabled until the guardian box is ticked", () => {
    mockDependants.mockReturnValue(query({ data: [] }));
    renderScreen(<DependantsScreen />);
    fireEvent.press(screen.getByRole("button", { name: "Add child / dependant" }));
    expect(screen.getByRole("header", { name: "Add child profile" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Link profile" })).toBeDisabled();
  });
});

describe("Payment methods", () => {
  it("lists saved cards and offers to make another the default", () => {
    mockMethods.mockReturnValue(query({ data: [
      { id: "pm1", brand: "visa", last4: "4242", expMonth: 4, expYear: 2028, isDefault: true },
      { id: "pm2", brand: "mastercard", last4: "4444", expMonth: 11, expYear: 2027, isDefault: false },
    ] }));
    renderScreen(<PaymentMethodsScreen />);
    expect(screen.getByText("VISA •••• 4242")).toBeOnTheScreen();
    expect(screen.getAllByRole("button", { name: "Make this card the default" })).toHaveLength(1);
  });

  it("opens the add-card sheet with Save disabled until the card is complete", () => {
    mockMethods.mockReturnValue(query({ data: [{ id: "pm1", brand: "visa", last4: "4242", expMonth: 4, expYear: 2028, isDefault: true }] }));
    renderScreen(<PaymentMethodsScreen />);
    fireEvent.press(screen.getByRole("button", { name: "Add payment method" }));
    expect(screen.getByRole("button", { name: "Save card securely" })).toBeDisabled();
  });
});

describe("Notification preferences", () => {
  const prefs = { pushEnabled: true, emailEnabled: true, smsEnabled: false, appointmentReminders: true, appointmentConfirmations: true, marketingUpdates: false };

  it("says so when a change couldn't be saved", () => {
    mockPrefs.mockReturnValue(query({ data: prefs }));
    renderScreen(<NotificationsScreen />);
    fireEvent(screen.getByRole("switch", { name: /Email notifications/ }), "valueChange", false);
    expect(mockUpdatePrefs).toHaveBeenCalledWith(expect.objectContaining({ emailEnabled: false }), expect.objectContaining({ onError: expect.any(Function) }));
    mockUpdatePrefs.mock.calls[0][1].onError();
    expect(Alert.alert).toHaveBeenCalledWith("Couldn't save that change", expect.stringContaining("back to what was saved"));
  });

  it("offers Try again when the settings can't load", () => {
    const failed = query({ isError: true });
    mockPrefs.mockReturnValue(failed);
    renderScreen(<NotificationsScreen />);
    fireEvent.press(screen.getByRole("button", { name: "Try again" }));
    expect(failed.refetch).toHaveBeenCalled();
  });
});

describe("Delete account", () => {
  it("keeps Delete disabled until DELETE is typed and the password entered", () => {
    renderScreen(<DeleteAccountScreen />);
    const del = () => screen.getByRole("button", { name: "Permanently delete account" });
    expect(del()).toBeDisabled();
    fireEvent.changeText(screen.getByPlaceholderText("DELETE"), "DELETE");
    expect(del()).toBeDisabled();
    fireEvent.changeText(screen.getByPlaceholderText("Verify account password"), "example-password");
    expect(del()).toBeEnabled();
  });
});
