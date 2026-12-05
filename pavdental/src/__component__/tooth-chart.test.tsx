import { fireEvent, screen } from "@testing-library/react-native";
import { renderScreen } from "./test-utils";
import OdontogramScreen from "@/app/(patient)/records/odontogram";
import { buildChart, findingDetail, findings, toothName } from "@/features/records/tooth-chart";
import { LOWER_CHART_ROW, UPPER_CHART_ROW } from "@/features/records/tooth-number";

const mockPush = jest.fn();
let mockParams: Record<string, string> = {};
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, replace: jest.fn(), back: jest.fn() }),
  useLocalSearchParams: () => mockParams,
  router: { back: jest.fn() },
}));
jest.mock("@/lib/pull-to-refresh", () => ({ usePullToRefresh: () => ({ refreshing: false, onRefresh: jest.fn() }) }));
jest.mock("@/features/auth/auth-store", () => ({ useCurrentUser: () => ({ id: "example-patient" }) }));
const mockChart = jest.fn();
jest.mock("@/features/hooks/use-dental-api", () => ({ useOdontogram: () => mockChart() }));

const sound = { mesial: "healthy", distal: "healthy", occlusal: "healthy", buccal: "healthy", lingual: "healthy" };
const tooth = (n: number, surfaces: Record<string, string> = {}, notes?: string) =>
  ({ toothNumber: n, quadrant: "upper_right", surfaces: { ...sound, ...surfaces }, notes, updatedAt: "2026-11-20T10:30:00Z" });
const result = (over: Record<string, unknown>) => ({ data: undefined, isLoading: false, isError: false, refetch: jest.fn(), ...over });
// Universal 3 = FDI 16, 19 = 36, 30 = 46.
const charted = [tooth(2), tooth(3, { occlusal: "decay" }, "Example note"), tooth(19, { mesial: "filled" }), tooth(30, { occlusal: "crown" })];

beforeEach(() => {
  jest.clearAllMocks();
  mockParams = {};
  mockChart.mockReturnValue(result({ data: charted }));
});

describe("tooth chart model", () => {
  it("keeps unrecorded teeth unrecorded and ranks decay above other findings", () => {
    const chart = buildChart([tooth(3, { occlusal: "decay", mesial: "filling" })]);
    expect(chart).toHaveLength(32);
    expect(chart[0].condition).toBe("unrecorded");
    expect(chart[2].condition).toBe("decay");
  });

  it("accepts the server's whole-tooth condition and the 'filled' spelling", () => {
    const chart = buildChart({ teeth: [{ number: 8, condition: "filled" }, { toothNumber: 9, condition: "missing" }] });
    expect(chart[7].condition).toBe("filling");
    expect(chart[8].condition).toBe("missing");
  });

  it("names teeth by arch, side and type, and lists findings in chart order", () => {
    expect(toothName(1)).toBe("Upper right third molar");
    expect(toothName(24)).toBe("Lower left central incisor");
    const chart = buildChart(charted);
    expect(findings(chart, [...UPPER_CHART_ROW, ...LOWER_CHART_ROW]).map((t) => t.toothNumber)).toEqual([3, 30, 19]);
    expect(findingDetail(chart[2])).toBe("Decay recorded · occlusal (biting)");
  });
});

describe("Tooth chart screen", () => {
  it("draws both arches facing the patient: 18…28 above 48…38", () => {
    renderScreen(<OdontogramScreen />);
    const teeth = screen.getAllByRole("button", { name: /^Tooth \d+, [^.]+: / }).map((b) => b.props.accessibilityLabel.match(/^Tooth (\d+)/)[1]);
    expect(teeth.slice(0, 16)).toEqual(["18", "17", "16", "15", "14", "13", "12", "11", "21", "22", "23", "24", "25", "26", "27", "28"]);
    expect(teeth.slice(16)).toEqual(["48", "47", "46", "45", "44", "43", "42", "41", "31", "32", "33", "34", "35", "36", "37", "38"]);
  });

  it("says not recorded, never sound, for a tooth without a record", () => {
    renderScreen(<OdontogramScreen />);
    expect(screen.getByRole("button", { name: "Tooth 18, Upper right third molar: Not recorded" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Tooth 17, Upper right second molar: Sound" })).toBeOnTheScreen();
  });

  it("selects a tooth from the chart and opens its recorded details", () => {
    renderScreen(<OdontogramScreen />);
    fireEvent.press(screen.getByRole("button", { name: "Tooth 46, Lower right first molar: Crown" }));
    // The floating pill names the chosen tooth and opens its details; the findings list has a row for it too.
    expect(screen.getAllByRole("button", { name: /^Tooth 46, Lower right first molar\. Crown/ })).toHaveLength(1);
    fireEvent.press(screen.getByRole("button", { name: "Open details for Tooth 46" }));
    expect(screen.getByRole("header", { name: "Tooth 46" })).toBeOnTheScreen();
  });

  it("lists findings and shows the dentist's note in the sheet", () => {
    renderScreen(<OdontogramScreen />);
    expect(screen.getByText("Decay recorded · occlusal (biting)")).toBeOnTheScreen();
    expect(screen.getByText("Filling · mesial (front)")).toBeOnTheScreen();
    fireEvent.press(screen.getByRole("button", { name: /^Tooth 16, Upper right first molar\. Decay/ }));
    expect(screen.getByText("Example note")).toBeOnTheScreen();
    fireEvent.press(screen.getByRole("button", { name: "Book an appointment" }));
    expect(mockPush).toHaveBeenLastCalledWith("/(patient)/booking/service-catalog");
  });

  it("opens straight to a tooth from a deep link", () => {
    mockParams = { tooth: "30", toothModal: "true" };
    renderScreen(<OdontogramScreen />);
    expect(screen.getByRole("header", { name: "Tooth 46" })).toBeOnTheScreen();
  });

  it("shows loading without claiming an empty chart", () => {
    mockChart.mockReturnValue(result({ isLoading: true }));
    renderScreen(<OdontogramScreen />);
    expect(screen.getByText("Loading your chart")).toBeOnTheScreen();
    expect(screen.queryByText("No chart yet")).toBeNull();
    expect(screen.queryAllByRole("button", { name: /^Tooth \d+,/ })).toHaveLength(0);
  });

  it("explains an initial failure and retries", () => {
    const retry = jest.fn();
    mockChart.mockReturnValue(result({ isError: true, refetch: retry }));
    renderScreen(<OdontogramScreen />);
    expect(screen.getByRole("alert")).toHaveTextContent(/couldn’t load your tooth chart/);
    expect(screen.queryByText("No chart yet")).toBeNull();
    fireEvent.press(screen.getByRole("button", { name: "Try again" }));
    expect(retry).toHaveBeenCalled();
  });

  it("offers an examination only when the chart loaded empty", () => {
    mockChart.mockReturnValue(result({ data: [] }));
    renderScreen(<OdontogramScreen />);
    expect(screen.getByText("No chart yet")).toBeOnTheScreen();
    fireEvent.press(screen.getByRole("button", { name: "Book an examination" }));
    expect(mockPush).toHaveBeenLastCalledWith("/(patient)/booking/service-catalog");
  });

  it("keeps the last chart when a refresh fails", () => {
    mockChart.mockReturnValue(result({ data: charted, isError: true }));
    renderScreen(<OdontogramScreen />);
    expect(screen.getByRole("alert")).toHaveTextContent(/Showing the last update/);
    expect(screen.getByRole("button", { name: "Tooth 16, Upper right first molar: Decay recorded" })).toBeOnTheScreen();
  });
});
