import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import SignUpScreen from "@/app/(auth)/sign-up";

const mockPush = jest.fn();
const mockRegister = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn() }),
  useLocalSearchParams: () => ({}),
}));
jest.mock("@/features/auth/auth-api", () => ({
  authApi: { register: (...args: unknown[]) => mockRegister(...args) },
}));

it("validates each step, retains details on back, and submits the complete registration once", async () => {
  mockRegister.mockResolvedValue({ verificationEmail: "sent" });
  render(<SignUpScreen />);
  fireEvent.press(screen.getByRole("button", { name: "Continue" }));
  expect(screen.getByText("Please enter a valid email address.")).toBeOnTheScreen();
  fireEvent.changeText(screen.getByLabelText("Email address"), "preview@example.test");
  fireEvent.press(screen.getByRole("button", { name: "Continue" }));
  fireEvent.press(screen.getByRole("button", { name: "Continue" }));
  expect(screen.getByText("Please enter your first and last name.")).toBeOnTheScreen();
  fireEvent.changeText(screen.getByLabelText("First name"), "Preview");
  fireEvent.changeText(screen.getByLabelText("Last name"), "Patient");
  fireEvent.press(screen.getByRole("button", { name: "Continue" }));
  fireEvent.press(screen.getByLabelText("Go back"));
  expect(screen.getByDisplayValue("Preview")).toBeOnTheScreen();
  fireEvent.press(screen.getByRole("button", { name: "Continue" }));
  fireEvent.press(screen.getByRole("button", { name: "Continue" }));
  fireEvent.changeText(screen.getByLabelText("Password"), "A synthetic long password");
  fireEvent.press(screen.getByTestId("sign-up-submit"));
  await waitFor(() => expect(mockRegister).toHaveBeenCalledTimes(1));
  expect(mockRegister).toHaveBeenCalledWith("preview@example.test", "A synthetic long password", "Preview", "Patient", undefined, undefined);
  await waitFor(() => expect(mockPush).toHaveBeenCalledWith(expect.objectContaining({ pathname: "/(auth)/verify-email" })));
});
