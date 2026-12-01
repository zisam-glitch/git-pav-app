import { fireEvent, render, screen } from "@testing-library/react-native";
import AccountCreatedScreen from "@/app/(auth)/account-created";

const mockResumeParams: { step?: string } = {};
const mockReplace = jest.fn();
const mockUnlock = jest.fn();
const mockSetProtection = jest.fn();
const mockSaveProtection = jest.fn();

jest.mock("expo-router", () => ({
  useRouter: () => ({ replace: mockReplace }),
  useLocalSearchParams: () => mockResumeParams,
}));
jest.mock("expo-local-authentication", () => ({
  SecurityLevel: { NONE: 0 },
  getEnrolledLevelAsync: async () => 1,
}));
jest.mock("@/features/auth/auth-store", () => ({
  useIsAuthenticated: () => false,
  useAuthStore: { getState: () => ({ user: null }) },
}));
jest.mock("@/features/app-lock/app-lock-store", () => ({
  useAppLockStore: {
    getState: () => ({ unlock: mockUnlock, setRequiresBiometric: mockSetProtection }),
  },
}));
jest.mock("@/lib/token-store", () => ({
  tokenStore: { setBiometricEnabled: (...args: unknown[]) => mockSaveProtection(...args) },
}));

it("confirms protection only after device authentication and routes profile setup through login", async () => {
  mockUnlock.mockResolvedValueOnce(false).mockResolvedValueOnce(true);
  render(<AccountCreatedScreen />);
  fireEvent.press(screen.getByRole("button", { name: "Continue" }));
  fireEvent.press(screen.getByRole("button", { name: "Enable passcode protection" }));
  await screen.findByText("Device authentication did not complete. You can retry or skip this step.");
  expect(mockSaveProtection).not.toHaveBeenCalled();

  fireEvent.press(screen.getByRole("button", { name: "Enable passcode protection" }));
  await screen.findByRole("header", { name: "App lock enabled" });
  expect(mockSaveProtection).toHaveBeenCalledWith(true);
  expect(mockSetProtection).toHaveBeenCalledWith(true);

  fireEvent.press(screen.getByRole("button", { name: "Continue" }));
  expect(screen.getByRole("header", { name: "Tell us about yourself" })).toBeOnTheScreen();
  fireEvent.press(screen.getByRole("button", { name: "Log in to set up my profile" }));
  expect(mockReplace).toHaveBeenCalledWith({ pathname: "/(auth)/sign-in", params: { setupProfile: "1" } });
});

it("resumes skipped passcode setup directly and advances to profile introduction in order", () => {
  mockResumeParams.step = "passcode";
  render(<AccountCreatedScreen />);
  expect(screen.getByRole("header", { name: "Set up passcode protection" })).toBeOnTheScreen();
  expect(screen.queryByRole("header", { name: "Email verified" })).toBeNull();
  fireEvent.press(screen.getByRole("button", { name: "Skip passcode setup" }));
  expect(screen.getByRole("header", { name: "Tell us about yourself" })).toBeOnTheScreen();
  delete mockResumeParams.step;
});
