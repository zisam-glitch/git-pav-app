import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { renderScreen } from "./test-utils";
import { Button } from "@/components";
import VanServiceAreaScreen from "@/app/(patient)/van/service-area";
import VanAccessDetailsScreen from "@/app/(patient)/van/access-details";
import { useVanStore } from "@/features/van/van-store";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, replace: jest.fn(), back: jest.fn() }),
  router: { back: jest.fn() },
}));
jest.mock("expo-location", () => ({
  getForegroundPermissionsAsync: jest.fn().mockResolvedValue({ status: "undetermined" }),
  requestForegroundPermissionsAsync: jest.fn().mockResolvedValue({ status: "denied" }),
  getCurrentPositionAsync: jest.fn(),
  Accuracy: { Balanced: 3 },
}));
const mockMap = jest.fn();
jest.mock("@/features/van/van-tracking-map", () => ({ VanTrackingMap: (props: unknown) => { mockMap(props); return null; } }));
const mockCoverage = jest.fn();
jest.mock("@/features/booking/booking-api", () => ({ checkVanCoverage: (...a: unknown[]) => mockCoverage(...a) }));
const mockAvailability = jest.fn();
const mockServices = jest.fn();
jest.mock("@/features/van/van-api", () => ({
  fetchVanAvailability: (...a: unknown[]) => mockAvailability(...a),
  fetchServices: (...a: unknown[]) => mockServices(...a),
}));

const lastMap = () => mockMap.mock.calls[mockMap.mock.calls.length - 1][0] as { pin: boolean; view: { home: { latitude: number; longitude: number } } };

beforeEach(() => {
  jest.clearAllMocks();
  useVanStore.getState().resetDraft();
});

describe("A working button", () => {
  it("keeps its label beside the spinner and can't be pressed twice", () => {
    const onPress = jest.fn();
    render(<Button title="Checking…" loading onPress={onPress} />);
    const button = screen.getByRole("button", { name: "Checking…" });
    expect(button).toBeBusy();
    expect(button).toBeDisabled();
    expect(screen.getByText("Checking…", { includeHiddenElements: true })).toBeOnTheScreen();
    fireEvent.press(button);
    expect(onPress).not.toHaveBeenCalled();
  });
});

describe("Van visit: where should the van come", () => {
  it("shows the area on a map with no pin and no step bar, and says under the field when the postcode is missing", () => {
    renderScreen(<VanServiceAreaScreen />);
    expect(screen.getByRole("header", { name: "Where should the van come?" })).toBeOnTheScreen();
    expect(screen.queryByRole("progressbar")).toBeNull();
    expect(lastMap().pin).toBe(false);
    fireEvent.press(screen.getByRole("button", { name: "Check this postcode" }));
    expect(screen.getByText("Enter a UK postcode to check.")).toBeOnTheScreen();
    expect(mockCoverage).not.toHaveBeenCalled();
  });

  it("moves the map to a covered postcode, gives the arrival estimate and lets the patient continue", async () => {
    let finish: (v: unknown) => void = () => {};
    mockCoverage.mockReturnValue(new Promise((resolve) => { finish = resolve; }));
    mockAvailability.mockResolvedValue({ available: true, etaLabel: "25 min", etaSeconds: 1500, queueLength: 0, vanId: "v", shiftId: "s", message: "" });
    renderScreen(<VanServiceAreaScreen />);
    fireEvent.changeText(screen.getByLabelText("Postcode"), "bd1 1aa");
    fireEvent.press(screen.getByRole("button", { name: "Check this postcode" }));
    // While it checks, the button says so and the other way in is off.
    expect(screen.getByRole("button", { name: "Checking…" })).toBeBusy();
    expect(screen.getByRole("button", { name: "Use my current location" })).toBeDisabled();
    expect(screen.queryByRole("button", { name: "Continue" })).toBeNull();

    finish({ isCovered: true, postcode: "BD1 1AA", coordinates: { lat: 53.79, lng: -1.75 } });
    expect(await screen.findByRole("header", { name: "Estimated arrival: 25 min" })).toBeOnTheScreen();
    expect(screen.getByText("The van is ready to drive straight to you.")).toBeOnTheScreen();
    expect(lastMap()).toMatchObject({ pin: true, view: { home: { latitude: 53.79, longitude: -1.75 } } });
    expect(useVanStore.getState()).toMatchObject({ postcode: "BD1 1AA", lat: 53.79, lng: -1.75, isCovered: true });
    fireEvent.press(screen.getByRole("button", { name: "Continue" }));
    expect(mockPush).toHaveBeenCalledWith("/(patient)/van/access-details");
  });

  it("offers a clinic or a video consult when the postcode is outside the area or no van is on shift", async () => {
    mockCoverage.mockResolvedValue({ isCovered: false, postcode: "LS1 4AP", coordinates: { lat: 53.8, lng: -1.55 } });
    renderScreen(<VanServiceAreaScreen />);
    fireEvent.changeText(screen.getByLabelText("Postcode"), "LS1 4AP");
    fireEvent.press(screen.getByRole("button", { name: "Check this postcode" }));
    expect(await screen.findByRole("header", { name: "The van doesn't reach this postcode yet" })).toBeOnTheScreen();
    expect(mockAvailability).not.toHaveBeenCalled();
    expect(screen.queryByRole("button", { name: "Continue" })).toBeNull();
    fireEvent.press(screen.getByRole("button", { name: "Visit a practice instead" }));
    expect(mockPush).toHaveBeenCalledWith("/(patient)/booking/service-catalog");

    // Typing a new postcode clears the old answer.
    fireEvent.changeText(screen.getByLabelText("Postcode"), "BD1 1AA");
    expect(screen.queryByRole("header", { name: "The van doesn't reach this postcode yet" })).toBeNull();
    mockCoverage.mockResolvedValue({ isCovered: true, postcode: "BD1 1AA", coordinates: { lat: 53.79, lng: -1.75 } });
    mockAvailability.mockResolvedValue({ available: false, etaLabel: null, etaSeconds: null, queueLength: 0, vanId: null, shiftId: null, message: "" });
    fireEvent.press(screen.getByRole("button", { name: "Check this postcode" }));
    expect(await screen.findByRole("header", { name: "No van is on shift near you right now" })).toBeOnTheScreen();
    fireEvent.press(screen.getByRole("button", { name: "Book a video consult" }));
    expect(mockPush).toHaveBeenCalledWith("/(patient)/booking/service-catalog?channel=video");
  });

  it("says so under the field when the check fails, with no answer left on screen", async () => {
    mockCoverage.mockRejectedValue(new Error("offline"));
    renderScreen(<VanServiceAreaScreen />);
    fireEvent.changeText(screen.getByLabelText("Postcode"), "BD1 1AA");
    fireEvent.press(screen.getByRole("button", { name: "Check this postcode" }));
    expect(await screen.findByText("We couldn't check that postcode. Check your connection and try again.")).toBeOnTheScreen();
    expect(lastMap().pin).toBe(false);
  });
});

describe("Van visit: address and access", () => {
  const services = [{ id: "s1", name: "Emergency exam", description: "Assessment and pain relief", durationMinutes: 30, pricePence: 9500, depositPence: 2000 }];

  it("shows the treatments' shape while they load, then the treatments", async () => {
    let finish: (v: unknown) => void = () => {};
    mockServices.mockReturnValue(new Promise((resolve) => { finish = resolve; }));
    renderScreen(<VanAccessDetailsScreen />);
    expect(screen.getByLabelText("Loading treatments")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Review your visit" })).toBeDisabled();
    finish(services);
    expect(await screen.findByRole("radio", { name: "Emergency exam" })).toBeOnTheScreen();
    expect(screen.queryByLabelText("Loading treatments")).toBeNull();
  });

  it("marks the fields that are missing instead of opening an alert, and goes on once they are filled", async () => {
    mockServices.mockResolvedValue(services);
    renderScreen(<VanAccessDetailsScreen />);
    await screen.findByRole("radio", { name: "Emergency exam" });
    fireEvent.press(screen.getByRole("button", { name: "Review your visit" }));
    expect(screen.getByText("Enter the street address the van should come to.")).toBeOnTheScreen();
    expect(screen.getByText("Enter the town or city.")).toBeOnTheScreen();
    expect(screen.getByText(/^Enter a full UK postcode/)).toBeOnTheScreen();
    expect(mockPush).not.toHaveBeenCalled();

    fireEvent.changeText(screen.getByLabelText("Street address"), "1 Example Street");
    expect(screen.queryByText("Enter the street address the van should come to.")).toBeNull();
    fireEvent.changeText(screen.getByLabelText("Town or city"), "Bradford");
    fireEvent.changeText(screen.getByLabelText("Postcode"), "bd1 1aa");
    fireEvent.press(screen.getByRole("button", { name: "Review your visit" }));
    expect(mockPush).toHaveBeenCalledWith("/(patient)/van/confirm");
    expect(useVanStore.getState()).toMatchObject({ addressLine1: "1 Example Street", postcode: "BD1 1AA", serviceId: "s1" });
  });

  it("offers to try again when the treatments can't be loaded", async () => {
    mockServices.mockRejectedValueOnce(new Error("offline")).mockResolvedValue(services);
    renderScreen(<VanAccessDetailsScreen />);
    expect(await screen.findByText("We couldn't load the treatments. Check your connection and try again.")).toBeOnTheScreen();
    fireEvent.press(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(screen.getByRole("radio", { name: "Emergency exam" })).toBeOnTheScreen());
  });
});
