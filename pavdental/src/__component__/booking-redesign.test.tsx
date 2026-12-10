import { StyleSheet } from "react-native";
import { act, fireEvent, screen } from "@testing-library/react-native";
import { renderScreen } from "./test-utils";
import ClinicianPickerScreen from "@/app/(patient)/booking/clinician-picker";
import ProviderProfileScreen from "@/app/(patient)/booking/provider-profile";
import SlotPickerScreen from "@/app/(patient)/booking/slot-picker";
import { useBookingStore } from "@/features/booking/booking-store";
import { colors } from "@/theme";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, replace: jest.fn(), back: jest.fn() }),
  useNavigation: () => ({ addListener: () => () => {} }),
  useLocalSearchParams: () => ({ id: "clin-1" }),
  router: { back: jest.fn() },
}));
jest.mock("@tanstack/react-query", () => ({ ...jest.requireActual("@tanstack/react-query"), useQueries: () => [] }));

const mockClinicians = jest.fn();
const mockSlots = jest.fn();
jest.mock("@/features/hooks/use-dental-api", () => ({
  useClinicians: () => mockClinicians(),
  useSlots: () => mockSlots(),
  useHoldSlotMutation: () => ({ mutateAsync: jest.fn(), isPending: false }),
}));

const clinician = { id: "clin-1", fullName: "Dr Example", roleTitle: "Principal dentist", gdcNumber: "000001", photoUrl: null, bio: "Synthetic profile.", specialisms: ["Preventive care"] };
const query = (over: Record<string, unknown>) => ({ data: undefined, isLoading: false, isError: false, refetch: jest.fn(), ...over });
const future = (h: number) => new Date(Date.now() + h * 3600_000).toISOString();

beforeEach(() => {
  jest.clearAllMocks();
  useBookingStore.setState({
    channel: "clinic", clinician: null, slot: null, holdExpiresAt: null,
    service: { id: "s1", name: "Dental check-up", pricePence: 5000, depositPence: 1000, supportedChannels: ["clinic"] } as never,
    clinic: { id: "clinic-1", name: "Example clinic" } as never,
  });
});

describe("Practitioner picker", () => {
  it("chooses 'first available' with no clinician and goes to the times", () => {
    mockClinicians.mockReturnValue(query({ data: [clinician] }));
    renderScreen(<ClinicianPickerScreen />);
    fireEvent.press(screen.getByRole("button", { name: "Any available clinician" }));
    expect(useBookingStore.getState().clinician).toBeNull();
    expect(mockPush).toHaveBeenCalledWith("/(patient)/booking/slot-picker");
  });

  it("keeps choosing a practitioner and reading their profile as two separate targets", () => {
    mockClinicians.mockReturnValue(query({ data: [clinician] }));
    renderScreen(<ClinicianPickerScreen />);
    fireEvent.press(screen.getByRole("link", { name: "View full profile for Dr Example" }));
    expect(mockPush).toHaveBeenCalledWith(expect.objectContaining({ params: { id: "clin-1" } }));
    expect(useBookingStore.getState().clinician).toBeNull();
    fireEvent.press(screen.getByRole("button", { name: "Dr Example" }));
    expect(useBookingStore.getState().clinician).toEqual(clinician);
  });
});

describe("Practitioner profile", () => {
  it("says what it is loading, rather than 'unavailable', and keeps the back circle", () => {
    mockClinicians.mockReturnValue(query({ isLoading: true }));
    renderScreen(<ProviderProfileScreen />);
    expect(screen.getByLabelText("Loading the practitioner")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Go back" })).toBeOnTheScreen();
    expect(screen.queryByText(/unavailable/)).toBeNull();
  });

  it("offers Try again when the practitioners can't load", () => {
    const failed = query({ isError: true });
    mockClinicians.mockReturnValue(failed);
    renderScreen(<ProviderProfileScreen />);
    fireEvent.press(screen.getByRole("button", { name: "Try again" }));
    expect(failed.refetch).toHaveBeenCalled();
  });

  it("names the practitioner on the book button in full", () => {
    mockClinicians.mockReturnValue(query({ data: [clinician] }));
    renderScreen(<ProviderProfileScreen />);
    fireEvent.press(screen.getByRole("button", { name: "Book with Dr Example" }));
    expect(mockPush).toHaveBeenCalledWith("/(patient)/booking/slot-picker");
  });
});

describe("Choose a time", () => {
  const slot = (id: string, hours: number) => ({ id, startTimeUtc: future(hours), endTimeUtc: future(hours + 0.5), displayTime: `0${id}:00`, dateFormatted: "", isAvailable: true, channel: "clinic" });

  it("has a title, and 'Soonest available' is not drawn as chosen until it is", async () => {
    mockSlots.mockReturnValue(query({ data: [slot("1", 2), slot("2", 3)] }));
    renderScreen(<SlotPickerScreen />);
    expect(screen.getByRole("header", { name: "Choose a time" })).toBeOnTheScreen();
    const chip = () => screen.getByRole("button", { name: "Soonest available" });
    expect(chip().props.accessibilityState).toMatchObject({ selected: false });
    // Not drawn in the chosen colour either: it used to look chosen from the start.
    const fillColor = () => {
      let node = screen.getByText("Soonest available").parent;
      while (node && !StyleSheet.flatten(node.props.style)?.backgroundColor) node = node.parent;
      return StyleSheet.flatten(node?.props.style)?.backgroundColor;
    };
    expect(fillColor()).not.toBe(colors.accent);
    expect(screen.getByRole("button", { name: /Choose a time slot/ })).toBeDisabled();
    await act(async () => { fireEvent.press(chip()); });
    expect(chip().props.accessibilityState).toMatchObject({ selected: true });
    expect(fillColor()).toBe(colors.accent);
  });
});
