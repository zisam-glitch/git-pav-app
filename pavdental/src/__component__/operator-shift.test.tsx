import { Alert } from "react-native";
import { QueryClientProvider } from "@tanstack/react-query";
import { createTestQueryClient } from "./query-test-client";
import { act, fireEvent, screen, waitFor } from "@testing-library/react-native";
import { renderScreen } from "./test-utils";
import OperatorShiftScreen from "@/app/(operator)/shift";
import OperatorIncomingScreen from "@/app/(operator)/incoming";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({ useRouter: () => ({ push: mockPush, replace: jest.fn(), back: jest.fn() }) }));
jest.mock("@/features/van/use-operator-location", () => ({
  useOperatorLocation: () => ({ fix: null, error: null, gpsActive: false }),
}));

const mockShiftData = jest.fn();
const mockAccept = jest.fn();

jest.mock("@/features/van/van-api", () => {
  const actual = jest.requireActual("@/features/van/van-api");
  return {
    ...actual,
    fetchCurrentShift: () => mockShiftData(),
    acceptRequest: (...args: unknown[]) => mockAccept(...args),
  };
});

jest.mock("@tanstack/react-query", () => {
  const actual = jest.requireActual("@tanstack/react-query");
  return {
    ...actual,
    useQuery: () => ({ data: mockShiftData(), isLoading: false, isError: false, refetch: jest.fn() }),
  };
});

const wrap = (ui: React.ReactElement) =>
  renderScreen(
    <QueryClientProvider client={createTestQueryClient({ defaultOptions: { queries: { retry: false } } })}>
      {ui}
    </QueryClientProvider>
  );

const request = {
  id: "req-1",
  phase: "queued",
  expiresAt: new Date(Date.now() + 3 * 60_000).toISOString(),
  etaSecondsSnapshot: 600,
  service: { name: "Check-up", durationMinutes: 30 },
  patient: { firstName: "Pat", lastName: "Example" },
  accessDetails: { city: "London", postcode: "SW1A 1", parkingType: "private_driveway" },
};

describe("Operator shift and incoming screens (Wise layout)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockAccept.mockResolvedValue({});
  });

  it("shows the van summary with an On shift switch row, and flat rows that open the same screens", () => {
    mockShiftData.mockReturnValue({
      shift: { id: "sh1", status: "online" },
      van: { name: "Van 1", registrationPlate: "AB12 CDE" },
      queue: [{ ...request, id: "stop-1", accessDetails: { addressLine1: "10 High St", postcode: "BD3 9TY" } }],
      incoming: [request],
    });

    wrap(<OperatorShiftScreen />);

    expect(screen.getByRole("header", { name: "Dispatch" })).toBeTruthy();
    expect(screen.getByText("Van 1")).toBeTruthy();
    expect(screen.getByText("AB12 CDE")).toBeTruthy();
    expect(screen.getByRole("switch", { name: "On shift" })).toBeTruthy();
    expect(screen.getByRole("header", { name: "Incoming" })).toBeTruthy();
    expect(screen.getByRole("header", { name: "Live queue (1 stop)" })).toBeTruthy();

    const rows = screen.getAllByRole("button", { name: "Pat Example" });
    expect(rows).toHaveLength(2);
    fireEvent.press(rows[0]);
    expect(mockPush).toHaveBeenLastCalledWith("/(operator)/incoming");
    fireEvent.press(rows[1]);
    expect(mockPush).toHaveBeenLastCalledWith("/(operator)/route");

    fireEvent.press(screen.getByRole("button", { name: "Settings and sign out" }));
    expect(mockPush).toHaveBeenLastCalledWith("/(operator)/operator-settings");
  });

  it("asks before ending a shift that still has stops", () => {
    const alertSpy = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    mockShiftData.mockReturnValue({
      shift: { id: "sh1", status: "online" },
      van: { name: "Van 1" },
      queue: [{ ...request, id: "stop-1" }],
      incoming: [],
    });

    wrap(<OperatorShiftScreen />);
    fireEvent.press(screen.getByRole("switch", { name: "On shift" }));
    expect(alertSpy).toHaveBeenCalledWith("Open Stops in Queue", expect.any(String), expect.any(Array));
    alertSpy.mockRestore();
  });

  it("offers Accept and Decline pills for each incoming request", async () => {
    const alertSpy = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    mockShiftData.mockReturnValue({ shift: { id: "sh1", status: "online" }, queue: [], incoming: [request] });

    wrap(<OperatorIncomingScreen />);

    expect(screen.getByRole("header", { name: "Incoming requests" })).toBeTruthy();
    expect(screen.getByText("Area: London, SW1A 1")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Decline" })).toBeTruthy();
    await act(async () => {
      fireEvent.press(screen.getByRole("button", { name: "Accept stop" }));
    });
    await waitFor(() => expect(mockAccept).toHaveBeenCalledWith("req-1"));
    alertSpy.mockRestore();
  });
});
