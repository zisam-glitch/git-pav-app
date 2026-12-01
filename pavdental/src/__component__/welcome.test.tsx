import { act, fireEvent, render, screen } from "@testing-library/react-native";
import WelcomeScreen from "@/app/(auth)/welcome";

let mockEmailEntry: string | undefined;
const mockPush = jest.fn();
const mockCheckEmail = jest.fn();
jest.mock("expo-font", () => ({ useFonts: () => [true, null] }));

jest.mock("expo-router", () => ({
  Stack: { Screen: () => null },
  useRouter: () => ({ push: mockPush }),
  useLocalSearchParams: () => ({ emailEntry: mockEmailEntry }),
}));
jest.mock("@/features/auth/auth-store", () => ({
  useAuthStore: { getState: () => ({ user: null, accessToken: null }) },
}));
jest.mock("@/features/auth/auth-api", () => ({
  authApi: { checkEmail: (email: string) => mockCheckEmail(email) },
}));

beforeEach(() => {
  mockEmailEntry = undefined;
  mockPush.mockReset();
  mockCheckEmail.mockReset();
  render(<WelcomeScreen />);
});

it("lets patients visit all three welcome pages and start registration from the last", () => {
  expect(screen.queryByRole("button", { name: "Log in" })).toBeNull();
  fireEvent.press(screen.getByRole("button", { name: "Get started" }));
  expect(screen.getByRole("header", { name: "Your next visit starts here." })).toBeOnTheScreen();
  fireEvent.press(screen.getByRole("button", { name: "Dental van visits" }));
  expect(screen.getByRole("header", { name: "Dental care that comes to your area." })).toBeOnTheScreen();
  fireEvent.press(screen.getByRole("button", { name: "Ways to get care" }));
  expect(screen.getByRole("header", { name: "Clinic, video or van. Your dental care." })).toBeOnTheScreen();
  fireEvent.press(screen.getByRole("button", { name: "Dental van visits" }));
  fireEvent.press(screen.getByRole("button", { name: "Sign up" }));
  expect(mockPush).toHaveBeenCalledWith("/(auth)/sign-up");
});

it("shows the email error next to the field without submitting invalid input", () => {
  mockEmailEntry = "1";
  screen.unmount();
  render(<WelcomeScreen />);
  fireEvent.changeText(screen.getByLabelText("Email address"), "invalid");
  fireEvent.press(screen.getByRole("button", { name: "Continue" }));

  expect(screen.getByRole("alert")).toHaveTextContent("Please enter a valid email address.");
  expect(mockCheckEmail).not.toHaveBeenCalled();
});

it("does not navigate when a lookup completes after the email form closes", async () => {
  let finishLookup!: (value: { exists: boolean }) => void;
  mockCheckEmail.mockReturnValue(new Promise((resolve) => { finishLookup = resolve; }));

  mockEmailEntry = "1";
  screen.unmount();
  render(<WelcomeScreen />);
  fireEvent.changeText(screen.getByLabelText("Email address"), "patient@example.test");
  fireEvent.press(screen.getByRole("button", { name: "Continue" }));
  expect(mockCheckEmail).toHaveBeenCalledWith("patient@example.test");
  fireEvent.press(screen.getByRole("button", { name: "Back to welcome" }));

  await act(async () => { finishLookup({ exists: true }); });

  expect(mockPush).not.toHaveBeenCalled();
  expect(screen.getByRole("header", { name: "Clinic, video or van. Your dental care." })).toBeOnTheScreen();
});
