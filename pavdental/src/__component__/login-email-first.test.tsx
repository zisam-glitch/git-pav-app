import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import SignInScreen from "@/app/(auth)/sign-in";

const mockCheckEmail = jest.fn();
const mockSignIn = jest.fn();
const mockPush = jest.fn();
const mockBack = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, back: mockBack }),
  useLocalSearchParams: () => ({}),
}));
jest.mock("@/features/auth/auth-api", () => ({
  authApi: {
    checkEmail: (...args: unknown[]) => mockCheckEmail(...args),
    signIn: (...args: unknown[]) => mockSignIn(...args),
  },
}));
beforeEach(() => jest.resetAllMocks());

it("checks the email before showing a password and signs in with the checked address", async () => {
  mockCheckEmail.mockResolvedValue({ exists: true });
  mockSignIn.mockResolvedValue({});
  render(<SignInScreen />);
  expect(screen.queryByLabelText("Password")).toBeNull();
  fireEvent.changeText(screen.getByLabelText("Your email"), " patient@example.test ");
  fireEvent.press(screen.getByRole("button", { name: "Continue" }));
  expect(mockCheckEmail).toHaveBeenCalledWith("patient@example.test");
  const password = await screen.findByLabelText("Password");
  expect(screen.queryByLabelText("Your email")).toBeNull();
  fireEvent.changeText(password, "Example-password-123!");
  fireEvent.press(screen.getByRole("button", { name: "Log in" }));
  await waitFor(() => expect(mockSignIn).toHaveBeenCalledWith("patient@example.test", "Example-password-123!", undefined));
  fireEvent.press(screen.getByRole("button", { name: "Change email" }));
  expect(screen.getByLabelText("Your email").props.value).toBe("patient@example.test");
  expect(screen.queryByLabelText("Password")).toBeNull();
});

it("keeps unknown emails on the first step and preserves the address for registration", async () => {
  mockCheckEmail.mockResolvedValue({ exists: false });
  render(<SignInScreen />);
  fireEvent.changeText(screen.getByLabelText("Your email"), "new@example.test");
  fireEvent.press(screen.getByRole("button", { name: "Continue" }));
  await screen.findByText("We couldn't find an account with this email.");
  expect(screen.queryByLabelText("Password")).toBeNull();
  fireEvent.press(screen.getByRole("button", { name: "Create an account" }));
  expect(mockPush).toHaveBeenCalledWith({ pathname: "/(auth)/sign-up", params: { email: "new@example.test" } });
  expect(mockSignIn).not.toHaveBeenCalled();
});

it("validates email locally and ignores a lookup after closing login", async () => {
  let finish!: (result: { exists: boolean }) => void;
  mockCheckEmail.mockReturnValue(new Promise(resolve => { finish = resolve; }));
  render(<SignInScreen />);
  fireEvent.changeText(screen.getByLabelText("Your email"), "invalid");
  fireEvent.press(screen.getByRole("button", { name: "Continue" }));
  expect(mockCheckEmail).not.toHaveBeenCalled();
  fireEvent.changeText(screen.getByLabelText("Your email"), "patient@example.test");
  fireEvent.press(screen.getByRole("button", { name: "Continue" }));
  fireEvent.press(screen.getByRole("button", { name: "Close login" }));
  await act(async () => finish({ exists: true }));
  expect(mockBack).toHaveBeenCalled();
  expect(screen.queryByLabelText("Password")).toBeNull();
});
