import { act, fireEvent, screen } from "@testing-library/react-native";
import { renderScreen } from "./test-utils";
import BookingSummaryScreen from "@/app/(patient)/booking/summary";
import { useBookingStore } from "@/features/booking/booking-store";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, replace: jest.fn(), back: jest.fn() }),
}));
jest.mock("@stripe/stripe-react-native", () => ({
  useStripe: () => ({ isPlatformPaySupported: async () => false }),
}));
jest.mock("@/features/booking/use-stripe-pay", () => ({ useStripePay: () => ({}) }));
jest.mock("@/features/hooks/use-dental-api", () => ({ useRewards: () => ({ data: undefined }) }));
jest.mock("@/features/account/account-hooks", () => ({ useDependants: () => ({ data: [] }) }));
jest.mock("@/features/booking/booking-api", () => ({
  ...jest.requireActual("@/features/booking/booking-api"),
  newBookingAttemptKey: () => "key-1",
}));
const mockRun = jest.fn();
jest.mock("@/features/booking/booking-payment", () => ({
  runBookingPayment: (...args: unknown[]) => mockRun(...args),
}));

beforeEach(() => {
  jest.clearAllMocks();
  useBookingStore.setState({
    channel: "clinic",
    service: { id: "check-up", name: "Check-up", pricePence: 8500, depositPence: 2500 } as never,
    clinic: { id: "c1", name: "Pav Dental" } as never,
    clinician: null,
    slot: { id: "s1", startTimeUtc: "2026-11-20T10:00:00Z", endTimeUtc: "2026-11-20T10:30:00Z", displayTime: "10:00", dateFormatted: "Fri 20 Nov" } as never,
    holdExpiresAt: Date.now() + 600_000,
  });
});

describe("Booking payment summary layout", () => {
  it("has a page title and headed sections for screen readers", () => {
    renderScreen(<BookingSummaryScreen />);
    const headers = screen.getAllByRole("header").map((h) => h.props.children);
    expect(headers).toEqual(expect.arrayContaining(["Review and pay", "Appointment details", "Payment breakdown"]));
  });

  it("still shows the treatment, the amounts and the cancellation policy", () => {
    renderScreen(<BookingSummaryScreen />);
    expect(screen.getByText("Check-up")).toBeTruthy();
    expect(screen.getByText("Deposit due today")).toBeTruthy();
    expect(screen.getByText("Cancellation policy")).toBeTruthy();
  });

  it("does not change how payment starts", async () => {
    mockRun.mockResolvedValueOnce({ kind: "cancelled" });
    renderScreen(<BookingSummaryScreen />);
    await act(async () => {
      fireEvent.press(screen.getByTestId("booking-pay-card"));
    });
    expect(mockRun.mock.calls[0][1]).toMatchObject({ service: { id: "check-up" }, slot: { id: "s1" }, method: "card" });
  });
});
