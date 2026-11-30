import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import OtpScreen from "@/app/(auth)/otp";

jest.mock("expo-router", () => ({
  useRouter: () => ({ back: jest.fn(), replace: jest.fn() }),
}));

const mockRequest = jest.fn();
const mockVerify = jest.fn();
jest.mock("@/features/auth/auth-api", () => ({
  authApi: {
    requestPhoneOtp: (...args: unknown[]) => mockRequest(...args),
    verifyPhoneOtp: (...args: unknown[]) => mockVerify(...args),
  },
}));

beforeEach(() => {
  jest.clearAllMocks();
  mockRequest.mockResolvedValue(undefined);
  mockVerify.mockResolvedValue(undefined);
});

async function requestCode() {
  render(<OtpScreen />);
  fireEvent.changeText(screen.getByLabelText("UK mobile phone"), "+44 7700 900123");
  fireEvent.press(screen.getByRole("button", { name: "Send code" }));
  await screen.findByText("We just sent you an SMS");
}

it("keeps the original number for verification while masking it on the code screen", async () => {
  await requestCode();
  expect(screen.getByText(/••••••0123/)).toBeTruthy();
  fireEvent.changeText(screen.getByLabelText("Security code, 6 digits"), "246810");
  fireEvent.press(screen.getByRole("button", { name: "Done" }));
  await waitFor(() => expect(mockVerify).toHaveBeenCalledWith("+44 7700 900123", "246810"));
});

it("keeps resend and change-number actions available and clears the previous code", async () => {
  await requestCode();
  fireEvent.changeText(screen.getByLabelText("Security code, 6 digits"), "246810");
  fireEvent.press(screen.getByRole("button", { name: "Try another way" }));
  expect(screen.getByRole("button", { name: "Resend code" })).toBeTruthy();
  fireEvent.press(screen.getByRole("button", { name: "Change phone number" }));
  fireEvent.press(screen.getByRole("button", { name: "Send code" }));
  await screen.findByText("We just sent you an SMS");
  expect(screen.getByLabelText("Security code, 6 digits").props.value).toBe("");
});
