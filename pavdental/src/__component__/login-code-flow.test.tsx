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
  fireEvent.changeText(screen.getByLabelText("Mobile number"), "07700 900123");
  fireEvent.press(screen.getByRole("button", { name: "Send code" }));
  await screen.findByText("We just sent you a code");
}

it("sends the number without spaces, so the server accepts it", async () => {
  await requestCode();
  expect(mockRequest).toHaveBeenCalledWith("+447700900123");
});

it("lets the patient pick another country code", async () => {
  render(<OtpScreen />);
  fireEvent.press(screen.getByTestId("country-code-picker"));
  fireEvent.changeText(screen.getByLabelText("Search countries"), "bangla");
  fireEvent.press(screen.getByTestId("country-BD"));
  expect(screen.getByText("+880")).toBeTruthy();
  fireEvent.changeText(screen.getByLabelText("Mobile number"), "01700 000000");
  fireEvent.press(screen.getByRole("button", { name: "Send code" }));
  await screen.findByText("We just sent you a code");
  expect(mockRequest).toHaveBeenCalledWith("+8801700000000");
});

it("keeps the original number for verification while masking it on the code screen", async () => {
  await requestCode();
  expect(screen.getByText(/••••••0123/)).toBeTruthy();
  fireEvent.changeText(screen.getByLabelText("Security code, 6 digits"), "246810");
  fireEvent.press(screen.getByRole("button", { name: "Done" }));
  await waitFor(() => expect(mockVerify).toHaveBeenCalledWith("+447700900123", "246810"));
});

it("keeps resend and change-number actions available and clears the previous code", async () => {
  await requestCode();
  fireEvent.changeText(screen.getByLabelText("Security code, 6 digits"), "246810");
  fireEvent.press(screen.getByRole("button", { name: "Try another way" }));
  expect(screen.getByRole("button", { name: "Resend code" })).toBeTruthy();
  fireEvent.press(screen.getByRole("button", { name: "Change phone number" }));
  fireEvent.press(screen.getByRole("button", { name: "Send code" }));
  await screen.findByText("We just sent you a code");
  expect(screen.getByLabelText("Security code, 6 digits").props.value).toBe("");
});
