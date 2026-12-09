import { fireEvent, screen } from "@testing-library/react-native";
import { renderScreen } from "./test-utils";
import OralHealthInsightsScreen from "@/app/(patient)/records/insights";
import { isSlotLogged, sessionsLogged, weeklyBrushing } from "@/features/records/brushing";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, replace: jest.fn(), back: jest.fn() }),
  router: { back: jest.fn() },
}));
jest.mock("@/lib/pull-to-refresh", () => ({ usePullToRefresh: () => ({ refreshing: false, onRefresh: jest.fn() }) }));
// A fixed Tuesday morning, so the "current session" is predictable.
jest.mock("@/features/records/brushing", () => ({
  ...jest.requireActual("@/features/records/brushing"),
  currentBrushingSlot: () => ({ day: "Tue", session: "am" }),
}));
const mockInsights = jest.fn();
const mockLog = jest.fn();
const mockLogState = { isPending: false, isError: false };
jest.mock("@/features/hooks/use-dental-api", () => ({
  useOralHealthInsights: () => mockInsights(),
  useLogBrushingMutation: () => ({ mutate: mockLog, ...mockLogState }),
}));

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const week = (logged: Record<string, [boolean, boolean]> = {}) =>
  DAYS.map((day) => ({ day, am: logged[day]?.[0] ?? false, pm: logged[day]?.[1] ?? false, durationSec: 0 }));
const result = (over: Record<string, unknown>) => ({ data: undefined, isLoading: false, isError: false, refetch: jest.fn(), ...over });
const full = { recallDaysRemaining: 84, weeklyBrushing: week({ Mon: [true, true] }), plaqueIndexPercent: 18, bleedingPercent: 6, practitionerAdvice: "Example advice" };

beforeEach(() => {
  jest.clearAllMocks();
  Object.assign(mockLogState, { isPending: false, isError: false });
  mockInsights.mockReturnValue(result({ data: full }));
});

describe("brushing week helpers", () => {
  it("counts logged sessions against the days the server returned", () => {
    expect(sessionsLogged(weeklyBrushing({ weeklyBrushing: week({ Mon: [true, true], Tue: [true, false] }) }))).toEqual({ logged: 3, possible: 14 });
    expect(weeklyBrushing({})).toEqual([]);
  });

  it("knows when the current session is already logged", () => {
    const w = weeklyBrushing({ weeklyBrushing: week({ Tue: [true, false] }) });
    expect(isSlotLogged(w, { day: "Tue", session: "am" })).toBe(true);
    expect(isSlotLogged(w, { day: "Tue", session: "pm" })).toBe(false);
  });
});

describe("Oral health activity", () => {
  it("shows the recall, the week, recorded measures and dentist advice", () => {
    renderScreen(<OralHealthInsightsScreen />);
    expect(screen.getByText("Due in about 3 months")).toBeOnTheScreen();
    expect(screen.getByText("2 of 14 logged")).toBeOnTheScreen();
    expect(screen.getByLabelText("Mon morning: logged")).toBeOnTheScreen();
    expect(screen.getByLabelText("Tue morning: not logged")).toBeOnTheScreen();
    expect(screen.getByLabelText("Plaque index: 18%")).toBeOnTheScreen();
    expect(screen.getByText("Example advice")).toBeOnTheScreen();
    fireEvent.press(screen.getByRole("button", { name: "Book early" }));
    expect(mockPush).toHaveBeenLastCalledWith("/(patient)/booking/service-catalog");
  });

  it("logs the current session with the existing request", () => {
    renderScreen(<OralHealthInsightsScreen />);
    fireEvent.press(screen.getByRole("button", { name: "Log this morning's brush (2 min)" }));
    expect(mockLog).toHaveBeenCalledWith({ day: "Tue", session: "am", durationSec: 120 });
  });

  it("does not offer to log a session that is already logged", () => {
    mockInsights.mockReturnValue(result({ data: { ...full, weeklyBrushing: week({ Tue: [true, false] }) } }));
    renderScreen(<OralHealthInsightsScreen />);
    expect(screen.queryByRole("button", { name: /Log this morning/ })).toBeNull();
    expect(screen.getByLabelText("This morning's brush is logged")).toBeOnTheScreen();
  });

  it("says when nothing is logged and nothing is measured, without inventing values", () => {
    mockInsights.mockReturnValue(result({ data: { recallDaysRemaining: null, weeklyBrushing: week(), plaqueIndexPercent: null, bleedingPercent: null, practitionerAdvice: null } }));
    renderScreen(<OralHealthInsightsScreen />);
    expect(screen.getByText("No brushing sessions logged this week.")).toBeOnTheScreen();
    expect(screen.getByText("Not set yet")).toBeOnTheScreen();
    expect(screen.getByLabelText("Plaque index: not recorded")).toBeOnTheScreen();
    expect(screen.getByLabelText("Bleeding on probe: not recorded")).toBeOnTheScreen();
    expect(screen.queryByText("Advice from your dentist")).toBeNull();
  });

  it("reports a failed save", () => {
    mockLogState.isError = true;
    renderScreen(<OralHealthInsightsScreen />);
    expect(screen.getByRole("alert")).toHaveTextContent("That didn't save. Please try again.");
  });

  it("separates loading, initial failure and a failed refresh", () => {
    mockInsights.mockReturnValue(result({ isLoading: true }));
    const loading = renderScreen(<OralHealthInsightsScreen />);
    expect(screen.getByLabelText("Loading your activity")).toBeOnTheScreen();
    expect(screen.queryByText("Next check-up")).toBeNull();
    loading.unmount();

    const retry = jest.fn();
    mockInsights.mockReturnValue(result({ isError: true, refetch: retry }));
    const failed = renderScreen(<OralHealthInsightsScreen />);
    expect(screen.getByRole("alert")).toHaveTextContent(/couldn't load your insights/);
    fireEvent.press(screen.getByRole("button", { name: "Try again" }));
    expect(retry).toHaveBeenCalled();
    failed.unmount();

    mockInsights.mockReturnValue(result({ data: full, isError: true }));
    renderScreen(<OralHealthInsightsScreen />);
    expect(screen.getByRole("alert")).toHaveTextContent(/Showing the last update/);
    expect(screen.getByText("Due in about 3 months")).toBeOnTheScreen();
  });
});
