import { fireEvent, screen } from "@testing-library/react-native";
import { renderScreen } from "./test-utils";
import AppointmentDetailScreen from "@/app/(patient)/appointments/[id]";
import RescheduleScreen from "@/app/(patient)/appointments/reschedule";
import { colors } from "@/theme";

const mockBack = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: mockBack }),
  router: { back: (...a: unknown[]) => mockBack(...a) },
  useLocalSearchParams: () => ({ id: "appt-1", appointmentId: "appt-1" }),
}));

const mockUseAppointment = jest.fn();
jest.mock("@/features/hooks/use-dental-api", () => ({
  useAppointment: (...a: unknown[]) => mockUseAppointment(...a),
  useCancelAppointmentMutation: () => ({ mutate: jest.fn(), isPending: false }),
  useRescheduleAppointmentMutation: () => ({ mutate: jest.fn(), isPending: false }),
  useSlots: () => ({ data: [], isLoading: false, isError: false, refetch: jest.fn() }),
}));

const hoursFromNow = (h: number) => new Date(Date.now() + h * 3600_000).toISOString();
const booking = (over: Record<string, unknown> = {}) => ({
  id: "appt-1", status: "confirmed", channel: "clinic", startTimeUtc: hoursFromNow(72), endTimeUtc: hoursFromNow(73),
  depositPaidPence: 2000, totalPricePence: 6500, service: { name: "Check-up" }, clinician: { fullName: "Dr Example" },
  clinic: { name: "Example clinic", address: "1 Example Street", postcode: "SW1A 1AA" }, accessDetails: null, ...over,
});
const query = (over: Record<string, unknown>) => ({ data: undefined, isLoading: false, isError: false, refetch: jest.fn(), ...over });

beforeEach(() => jest.clearAllMocks());

describe("Appointment detail", () => {
  it("shows the video consult instructions in readable text, not white on the pale panel", () => {
    mockUseAppointment.mockReturnValue(query({ data: booking({ channel: "video", clinic: null }) }));
    renderScreen(<AppointmentDetailScreen />);
    const instructions = screen.getByText(/Answer the triage questions first/);
    expect(instructions).toHaveStyle({ color: colors.secondaryLabel });
    expect(screen.getByText(/The waiting room opens/)).toHaveStyle({ color: colors.secondaryLabel });
  });

  it("keeps a way back when the appointment can't load", () => {
    const failed = query({ isError: true });
    mockUseAppointment.mockReturnValue(failed);
    renderScreen(<AppointmentDetailScreen />);
    fireEvent.press(screen.getByRole("button", { name: "Go back" }));
    expect(mockBack).toHaveBeenCalled();
    fireEvent.press(screen.getByRole("button", { name: "Try again" }));
    expect(failed.refetch).toHaveBeenCalled();
  });

  it("shows a placeholder under the title while loading", () => {
    mockUseAppointment.mockReturnValue(query({ isLoading: true }));
    renderScreen(<AppointmentDetailScreen />);
    expect(screen.getByLabelText("Loading your appointment")).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Appointment details" })).toBeOnTheScreen();
  });

  it("says a visit inside 48 hours can't be moved, and offers no Reschedule", () => {
    mockUseAppointment.mockReturnValue(query({ data: booking({ startTimeUtc: hoursFromNow(20), endTimeUtc: hoursFromNow(21) }) }));
    renderScreen(<AppointmentDetailScreen />);
    expect(screen.getByText(/can be moved up to 48 hours before the visit/)).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Reschedule" })).toBeNull();
  });
});

describe("Choose a new time", () => {
  it("says the booking couldn't load, not that it is missing, and offers Try again", () => {
    const failed = query({ isError: true });
    mockUseAppointment.mockReturnValue(failed);
    renderScreen(<RescheduleScreen />);
    expect(screen.getByRole("alert")).toHaveTextContent(/couldn't load this booking/);
    expect(screen.queryByText("Booking not found")).toBeNull();
    fireEvent.press(screen.getByRole("button", { name: "Try again" }));
    expect(failed.refetch).toHaveBeenCalled();
  });

  it("keeps the back circle and title while the booking loads", () => {
    mockUseAppointment.mockReturnValue(query({ isLoading: true }));
    renderScreen(<RescheduleScreen />);
    expect(screen.getByRole("header", { name: "Choose a new time" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Go back" })).toBeOnTheScreen();
  });
});
