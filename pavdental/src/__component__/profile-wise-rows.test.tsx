import { fireEvent, screen } from "@testing-library/react-native";
import { Clipboard } from "react-native";
import { renderScreen } from "./test-utils";
import ReferScreen from "@/app/(patient)/(tabs)/profile/refer";
import { TwoStepCard } from "@/features/security/two-step-card";

jest.mock("expo-router", () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: jest.fn() }),
  router: { back: jest.fn() },
}));

jest.mock("@/features/referrals/referrals-api", () => ({
  ...jest.requireActual("@/features/referrals/referrals-api"),
  useReferrals: () => ({
    data: { code: "EXAMPLE26", voucherPence: 2500, minVisitPence: 15000, friendsJoined: 0, vouchers: [] },
    isLoading: false,
    isError: false,
    error: null,
    refetch: jest.fn(),
  }),
}));

const mockRequestCode = jest.fn();
jest.mock("@/features/account/account-api", () => ({
  accountApi: { requestSecurityCode: (...a: unknown[]) => mockRequestCode(...a), enableTwoStep: jest.fn(), disableTwoStep: jest.fn() },
}));
jest.mock("@/features/auth/auth-store", () => ({
  useCurrentUser: () => ({ id: "u1", role: "patient", email: "patient@example.test", mfaEnabled: false }),
  useAuthStore: { getState: () => ({ updateUser: jest.fn() }) },
}));

beforeEach(() => jest.clearAllMocks());

describe("Refer a friend", () => {
  it("copies the code from the Copy pill and keeps Share pinned", () => {
    const setString = jest.spyOn(Clipboard, "setString").mockImplementation(() => {});
    renderScreen(<ReferScreen />);
    fireEvent.press(screen.getByRole("button", { name: "Copy your code" }));
    expect(setString).toHaveBeenCalledWith("EXAMPLE26");
    expect(screen.getByText("Copied")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Share your code" })).toBeOnTheScreen();
  });
});

describe("Two-step sign-in row", () => {
  it("is a switch that sends a code before anything changes", async () => {
    mockRequestCode.mockResolvedValue({});
    renderScreen(<TwoStepCard />);
    const toggle = screen.getByRole("switch", { name: "Two-step sign-in" });
    expect(toggle).not.toBeChecked();
    fireEvent.press(toggle);
    expect(mockRequestCode).toHaveBeenCalled();
    expect(await screen.findByText(/We've sent a code/)).toBeOnTheScreen();
    expect(screen.getByRole("switch", { name: "Two-step sign-in" })).not.toBeChecked();
  });
});
