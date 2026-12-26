import { act, renderHook, waitFor } from "@testing-library/react-native";
import * as Location from "expo-location";
import { startShiftBackgroundLocation } from "@/features/van/background-location";

jest.mock("expo-location", () => ({
  Accuracy: { Balanced: 3 },
  ActivityType: { AutomotiveNavigation: 2 },
  getForegroundPermissionsAsync: jest.fn(),
  requestForegroundPermissionsAsync: jest.fn(),
  getBackgroundPermissionsAsync: jest.fn(),
  requestBackgroundPermissionsAsync: jest.fn(),
  hasStartedLocationUpdatesAsync: jest.fn(),
  startLocationUpdatesAsync: jest.fn(),
  stopLocationUpdatesAsync: jest.fn(),
  watchPositionAsync: jest.fn(),
}));
jest.mock("expo-task-manager", () => ({ defineTask: jest.fn(), isTaskDefined: jest.fn(() => true) }));
jest.mock("@/features/van/van-api", () => ({ sendLocationPing: jest.fn() }));

import { useOperatorLocation } from "@/features/van/use-operator-location";

const loc = Location as jest.Mocked<typeof Location>;
const answer = (granted: boolean, canAskAgain = true) =>
  ({ granted, canAskAgain, status: granted ? "granted" : "denied", expires: "never" }) as never;

describe("Background location is explained before Android asks", () => {
  const g = globalThis as unknown as { __DEV__: boolean };
  const dev = g.__DEV__;

  beforeEach(() => {
    jest.clearAllMocks();
    loc.getForegroundPermissionsAsync.mockResolvedValue(answer(true));
    loc.getBackgroundPermissionsAsync.mockResolvedValue(answer(false));
    loc.requestBackgroundPermissionsAsync.mockResolvedValue(answer(true));
    loc.hasStartedLocationUpdatesAsync.mockResolvedValue(false);
    loc.watchPositionAsync.mockResolvedValue({ remove: jest.fn() } as never);
  });
  afterEach(() => {
    g.__DEV__ = dev;
  });

  it("doesn't ask until the operator has agreed", async () => {
    await expect(startShiftBackgroundLocation()).resolves.toBe("needs-disclosure");
    expect(loc.requestBackgroundPermissionsAsync).not.toHaveBeenCalled();
    await expect(startShiftBackgroundLocation({ disclosureAccepted: true })).resolves.toBe("started");
    expect(loc.startLocationUpdatesAsync).toHaveBeenCalledTimes(1);
  });

  it("starts without asking again once allowed, and stays off when refused for good", async () => {
    loc.getBackgroundPermissionsAsync.mockResolvedValue(answer(true));
    await expect(startShiftBackgroundLocation()).resolves.toBe("started");
    loc.getBackgroundPermissionsAsync.mockResolvedValue(answer(false, false));
    await expect(startShiftBackgroundLocation({ disclosureAccepted: true })).resolves.toBe("denied");
    expect(loc.requestBackgroundPermissionsAsync).not.toHaveBeenCalled();
  });

  it("shows the explanation on shift, then starts after Continue", async () => {
    g.__DEV__ = false;
    const { result, unmount } = renderHook(() => useOperatorLocation({ enabled: true }));
    await waitFor(() => expect(result.current.needsBackgroundDisclosure).toBe(true));
    expect(loc.requestBackgroundPermissionsAsync).not.toHaveBeenCalled();
    await act(async () => result.current.acceptBackgroundDisclosure());
    expect(result.current.needsBackgroundDisclosure).toBe(false);
    expect(loc.startLocationUpdatesAsync).toHaveBeenCalledTimes(1);
    unmount();
  });

  it("never asks Android when the operator chooses Not now", async () => {
    g.__DEV__ = false;
    const { result, unmount } = renderHook(() => useOperatorLocation({ enabled: true }));
    await waitFor(() => expect(result.current.needsBackgroundDisclosure).toBe(true));
    act(() => result.current.declineBackgroundDisclosure());
    expect(result.current.needsBackgroundDisclosure).toBe(false);
    expect(loc.requestBackgroundPermissionsAsync).not.toHaveBeenCalled();
    unmount();
  });
});
