import { fireEvent, screen } from "@testing-library/react-native";
import { renderScreen } from "./test-utils";
import SessionsScreen from "@/app/(patient)/(tabs)/profile/sessions";
import ConsentScreen from "@/app/(patient)/(tabs)/profile/consent";
import SecurityScreen from "@/app/(patient)/(tabs)/profile/security";

jest.mock("expo-router", () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: jest.fn() }),
  router: { back: jest.fn() },
}));
jest.mock("expo-haptics", () => ({ notificationAsync: jest.fn(), NotificationFeedbackType: { Success: "s", Error: "e" } }));
jest.mock("@/features/auth/auth-store", () => ({ useCurrentUser: () => ({ id: "u1", email: "patient@example.test", emailVerified: true }) }));
jest.mock("@/features/security/two-step-card", () => ({ TwoStepCard: () => null }));
jest.mock("@/features/security/biometric-hooks", () => ({
  useBiometrics: () => ({ isSupported: false, isEnrolled: false, biometricType: "Face ID", isBiometricLockEnabled: false, toggleBiometricLock: jest.fn() }),
}));

const mockSessions = jest.fn();
jest.mock("@/features/security/security-hooks", () => ({
  useSessionsQuery: () => mockSessions(),
  useRevokeSessionMutation: () => ({ mutateAsync: jest.fn(), isPending: false }),
  useRevokeAllOtherSessionsMutation: () => ({ mutateAsync: jest.fn(), isPending: false }),
}));
const mockConsents = jest.fn();
jest.mock("@/features/account/account-hooks", () => ({
  useCurrentConsents: () => mockConsents(),
  useConsentHistory: () => ({ data: [] }),
  useToggleMarketingConsentMutation: () => ({ mutateAsync: jest.fn(), isPending: false }),
  useExportDataAccessMutation: () => ({ mutateAsync: jest.fn(), isPending: false }),
  useChangePasswordMutation: () => ({ mutateAsync: jest.fn(), isPending: false }),
  useResendVerificationMutation: () => ({ mutateAsync: jest.fn(), isPending: false }),
}));

const session = (id: string, over: Record<string, unknown> = {}) => ({ id, deviceInfo: `Device ${id}`, createdAt: "2026-11-28T09:05:00Z", ...over });
const query = (over: Record<string, unknown>) => ({ data: undefined, isLoading: false, isError: false, refetch: jest.fn(), ...over });

beforeEach(() => jest.clearAllMocks());

describe("Active sessions", () => {
  it("marks the device the server names, not the newest one", () => {
    mockSessions.mockReturnValue(query({ data: [session("a", { isCurrent: false }), session("b", { isCurrent: true })] }));
    renderScreen(<SessionsScreen />);
    expect(screen.getAllByText("This device")).toHaveLength(1);
    // Revoke is offered for the other device only.
    expect(screen.getAllByRole("button", { name: /Sign out session on/ })).toHaveLength(1);
    expect(screen.getByRole("button", { name: "Sign out session on Device a" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Sign out all other devices" })).toBeOnTheScreen();
  });

  it("doesn't offer to sign out 'all others' when it can't tell which device this is", () => {
    mockSessions.mockReturnValue(query({ data: [session("a"), session("b")] }));
    renderScreen(<SessionsScreen />);
    expect(screen.queryByText("This device")).toBeNull();
    expect(screen.queryByRole("button", { name: "Sign out all other devices" })).toBeNull();
    // The same query finds it when the server does say which device this is.
    mockSessions.mockReturnValue(query({ data: [session("a", { isCurrent: true }), session("b", { isCurrent: false })] }));
    renderScreen(<SessionsScreen />);
    expect(screen.getByRole("button", { name: "Sign out all other devices" })).toBeOnTheScreen();
  });

  it("says it couldn't load, rather than 'no sessions', and offers Try again", () => {
    const failed = query({ isError: true });
    mockSessions.mockReturnValue(failed);
    renderScreen(<SessionsScreen />);
    expect(screen.getByRole("alert")).toHaveTextContent(/couldn't load your sessions/);
    expect(screen.queryByText("No active device sessions found.")).toBeNull();
    fireEvent.press(screen.getByRole("button", { name: "Try again" }));
    expect(failed.refetch).toHaveBeenCalled();
  });
});

describe("Privacy and consent", () => {
  it("doesn't show every consent as Pending and marketing as Opted Out when the load failed", () => {
    mockConsents.mockReturnValue(query({ isError: true }));
    renderScreen(<ConsentScreen />);
    expect(screen.getByRole("alert")).toHaveTextContent(/couldn't load your consents/);
    expect(screen.queryByText("Pending")).toBeNull();
    expect(screen.queryByText("Opted Out")).toBeNull();
  });

  it("shows a placeholder while loading, then the saved consents", () => {
    mockConsents.mockReturnValue(query({ isLoading: true }));
    const view = renderScreen(<ConsentScreen />);
    expect(screen.getByLabelText("Loading your consents")).toBeOnTheScreen();
    view.unmount();
    mockConsents.mockReturnValue(query({ data: [
      { consentType: "data_processing", isGranted: true, version: 3, grantedAt: "2026-10-01T10:00:00Z" },
      { consentType: "clinical_records", isGranted: true, version: 2, grantedAt: "2026-10-01T10:00:00Z" },
    ] }));
    renderScreen(<ConsentScreen />);
    expect(screen.getAllByText("Active")).toHaveLength(2);
    expect(screen.getByText("Version: v3")).toBeOnTheScreen();
  });
});

describe("Security & privacy", () => {
  it("opens the password change full screen with Update password pinned", () => {
    renderScreen(<SecurityScreen />);
    expect(screen.queryByRole("button", { name: "Update password" })).toBeNull();
    fireEvent.press(screen.getByText("Change account password"));
    expect(screen.getByRole("button", { name: "Update password" })).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Change password" })).toBeOnTheScreen();
  });
});
