import { fireEvent, screen } from "@testing-library/react-native";
import { renderScreen } from "./test-utils";
import PatientRecordsScreen from "@/app/(patient)/(tabs)/records";
import { recallSummary, toothChartSummary } from "@/features/records/records-summary";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, replace: jest.fn(), back: jest.fn() }),
}));
jest.mock("@/lib/pull-to-refresh", () => ({ usePullToRefresh: () => ({ refreshing: false, onRefresh: jest.fn() }) }));
jest.mock("@/features/auth/auth-store", () => ({ useCurrentUser: () => ({ id: "example-patient" }) }));

const mockChart = jest.fn();
const mockInsights = jest.fn();
jest.mock("@/features/hooks/use-dental-api", () => ({
  useOdontogram: () => mockChart(),
  useOralHealthInsights: () => mockInsights(),
}));

const tooth = (n: number, surfaces: Record<string, string> = {}) => ({ toothNumber: n, surfaces: { occlusal: "healthy", ...surfaces } });
const result = (over: Record<string, unknown>) => ({ data: undefined, isLoading: false, isError: false, refetch: jest.fn(), ...over });

beforeEach(() => {
  jest.clearAllMocks();
  mockChart.mockReturnValue(result({ data: [tooth(1), tooth(2, { occlusal: "decay" }), tooth(3, { mesial: "filling" })] }));
  mockInsights.mockReturnValue(result({ data: { recallDaysRemaining: 84 } }));
});

describe("record summaries", () => {
  it("never reports a failed or unfinished chart request as an empty chart", () => {
    expect(toothChartSummary({ data: undefined, isLoading: true })).toBe("Loading your chart");
    expect(toothChartSummary({ data: undefined, isError: true })).toBe("Your chart summary is unavailable");
    expect(toothChartSummary({ data: [] })).toBe("Added after your first check-up");
  });

  it("counts teeth with any non-healthy surface as findings, not issues", () => {
    expect(toothChartSummary({ data: [tooth(1), tooth(2, { distal: "crown" })] })).toBe("2 teeth charted · 1 with findings");
    expect(toothChartSummary({ data: [tooth(1)] })).toBe("1 tooth charted · no findings recorded");
  });

  it("describes the recall only when the practice has set one", () => {
    expect(recallSummary({ data: { recallDaysRemaining: null } })).toBe("Brushing log and recall reminders");
    expect(recallSummary({ data: undefined, isError: true })).toBe("Brushing log and recall reminders");
    expect(recallSummary({ data: { recallDaysRemaining: 0 } })).toBe("Your check-up is due");
    expect(recallSummary({ data: { recallDaysRemaining: 1 } })).toBe("Next check-up due in 1 day");
    expect(recallSummary({ data: { recallDaysRemaining: 21.2 } })).toBe("Next check-up due in 22 days");
    expect(recallSummary({ data: { recallDaysRemaining: 84 } })).toBe("Next check-up due in about 3 months");
  });
});

describe("Records hub", () => {
  it("shows every records destination at once and opens each existing route", () => {
    renderScreen(<PatientRecordsScreen />);
    const routes: [string, string][] = [
      ["Tooth chart", "/(patient)/records/odontogram"],
      ["Oral health activity", "/(patient)/records/insights"],
      ["Treatment plans", "/(patient)/records/plans"],
      ["Prescriptions", "/(patient)/records/prescriptions"],
      ["Documents", "/(patient)/records/vault"],
      ["Payment plans", "/(patient)/records/financing"],
    ];
    for (const [title, route] of routes) {
      fireEvent.press(screen.getByRole("button", { name: new RegExp(`^${title}\\.`) }));
      expect(mockPush).toHaveBeenLastCalledWith(route);
    }
    expect(screen.getByText("3 teeth charted · 2 with findings")).toBeOnTheScreen();
    expect(screen.getByText("Next check-up due in about 3 months")).toBeOnTheScreen();
    expect(screen.queryByText("No chart yet")).toBeNull();
  });

  it("offers an examination only when the chart has loaded empty", () => {
    mockChart.mockReturnValue(result({ data: [] }));
    renderScreen(<PatientRecordsScreen />);
    expect(screen.getByText("No chart yet")).toBeOnTheScreen();
    fireEvent.press(screen.getByRole("button", { name: "Book an examination" }));
    expect(mockPush).toHaveBeenLastCalledWith("/(patient)/booking/service-catalog");
  });

  it("does not claim an empty chart while loading", () => {
    mockChart.mockReturnValue(result({ isLoading: true }));
    mockInsights.mockReturnValue(result({ isLoading: true }));
    renderScreen(<PatientRecordsScreen />);
    expect(screen.getByText("Loading your chart")).toBeOnTheScreen();
    expect(screen.queryByText("No chart yet")).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("explains an initial failure and retries both requests", () => {
    const chartRetry = jest.fn();
    const insightsRetry = jest.fn();
    mockChart.mockReturnValue(result({ isError: true, refetch: chartRetry }));
    mockInsights.mockReturnValue(result({ isError: true, refetch: insightsRetry }));
    renderScreen(<PatientRecordsScreen />);
    expect(screen.getByRole("alert")).toHaveTextContent(/couldn’t load your chart summary/);
    expect(screen.queryByText("No chart yet")).toBeNull();
    fireEvent.press(screen.getByRole("button", { name: "Try again" }));
    expect(chartRetry).toHaveBeenCalled();
    expect(insightsRetry).toHaveBeenCalled();
  });

  it("keeps cached summaries visible when a refresh fails", () => {
    mockChart.mockReturnValue(result({ data: [tooth(1)], isError: true }));
    renderScreen(<PatientRecordsScreen />);
    expect(screen.getByRole("alert")).toHaveTextContent(/Showing the last update/);
    expect(screen.getByText("1 tooth charted · no findings recorded")).toBeOnTheScreen();
  });
});
