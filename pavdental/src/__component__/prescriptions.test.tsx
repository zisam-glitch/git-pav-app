import { act, fireEvent, screen } from "@testing-library/react-native";
import { Linking } from "react-native";
import { renderScreen } from "./test-utils";
import PrescriptionsScreen from "@/app/(patient)/records/prescriptions";
import PrescriptionDetailScreen from "@/app/(patient)/records/prescriptions/[id]";

const mockPush = jest.fn();
let mockParams: Record<string, string> = {};
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, replace: jest.fn(), back: jest.fn() }),
  useLocalSearchParams: () => mockParams,
  router: { back: jest.fn() },
}));
jest.mock("@/lib/pull-to-refresh", () => ({ usePullToRefresh: () => ({ refreshing: false, onRefresh: jest.fn() }) }));
jest.mock("@/features/auth/auth-store", () => ({ useCurrentUser: () => ({ id: "u1" }) }));
const mockList = jest.fn();
const mockPdf = jest.fn();
jest.mock("@/features/hooks/use-dental-api", () => ({
  usePatientPrescriptions: () => mockList(),
  usePrescriptionPdfLinkMutation: () => ({ mutateAsync: (...a: unknown[]) => mockPdf(...a), isPending: false }),
}));

const rx = (id: string, over: Record<string, unknown> = {}) => ({
  id, drugName: `Drug ${id}`, strength: "500 mg", form: "Capsules", dosageInstructions: "One capsule three times a day",
  durationDays: 7, createdAt: "2026-11-28T10:30:00Z", status: "active", clinician: { fullName: "Dr Example", gdcNumber: "00000" },
  refillsRemaining: 0, hasPdf: true, ...over,
});
const result = (over: Record<string, unknown>) => ({ data: undefined, isLoading: false, isError: false, refetch: jest.fn(), ...over });

beforeEach(() => { jest.clearAllMocks(); mockParams = {}; });

describe("Prescriptions list", () => {
  it("groups active and past courses, newest first, and opens the one tapped", () => {
    mockList.mockReturnValue(result({ data: [
      rx("old", { status: "completed", createdAt: "2026-09-02T10:30:00Z" }),
      rx("a1", { createdAt: "2026-11-25T10:30:00Z" }),
      rx("a2"),
    ] }));
    renderScreen(<PrescriptionsScreen />);
    expect(screen.getByText("2 active · 1 past course")).toBeOnTheScreen();
    const rows = screen.getAllByRole("button", { name: /^Prescription / });
    expect(rows.map((r) => r.props.accessibilityLabel.split(",")[0])).toEqual(["Prescription Drug a2 500 mg", "Prescription Drug a1 500 mg", "Prescription Drug old 500 mg"]);
    expect(screen.getByText("Completed")).toBeOnTheScreen();
    fireEvent.press(rows[2]);
    expect(mockPush).toHaveBeenLastCalledWith({ pathname: "/(patient)/records/prescriptions/[id]", params: { id: "old" } });
  });

  it("says when a field is not recorded instead of inventing it", () => {
    mockList.mockReturnValue(result({ data: [{ id: "x", status: "active" }] }));
    renderScreen(<PrescriptionsScreen />);
    expect(screen.getByText("Not recorded")).toBeOnTheScreen();
    expect(screen.getByText("Not recorded · Not recorded")).toBeOnTheScreen();
    expect(screen.getByText("Issue date not recorded")).toBeOnTheScreen();
  });

  it("separates loading, empty, initial error and a failed refresh", () => {
    mockList.mockReturnValue(result({ isLoading: true }));
    const a = renderScreen(<PrescriptionsScreen />);
    expect(screen.getByLabelText("Loading prescriptions")).toBeOnTheScreen();
    expect(screen.queryByText("No prescriptions")).toBeNull();
    a.unmount();

    mockList.mockReturnValue(result({ data: [] }));
    const b = renderScreen(<PrescriptionsScreen />);
    expect(screen.getByText("No prescriptions")).toBeOnTheScreen();
    b.unmount();

    const retry = jest.fn();
    mockList.mockReturnValue(result({ isError: true, refetch: retry }));
    const c = renderScreen(<PrescriptionsScreen />);
    fireEvent.press(screen.getByRole("button", { name: "Try again" }));
    expect(retry).toHaveBeenCalled();
    expect(screen.queryByText("No prescriptions")).toBeNull();
    c.unmount();

    mockList.mockReturnValue(result({ data: [rx("a1")], isError: true }));
    renderScreen(<PrescriptionsScreen />);
    expect(screen.getByRole("alert")).toHaveTextContent(/Showing the last update/);
    expect(screen.getByText("Drug a1 500 mg")).toBeOnTheScreen();
  });
});

describe("Prescription detail", () => {
  it("shows only the prescription asked for, with its dose, dispensing and repeat note", () => {
    mockParams = { id: "a1" };
    mockList.mockReturnValue(result({ data: [rx("a0"), rx("a1", { reference: "RX-1", notes: "Example note" })] }));
    renderScreen(<PrescriptionDetailScreen />);
    expect(screen.getByRole("header", { name: "Drug a1 500 mg" })).toBeOnTheScreen();
    expect(screen.queryByText("Drug a0 500 mg")).toBeNull();
    expect(screen.getByText("One capsule three times a day")).toBeOnTheScreen();
    expect(screen.getByText("Dr Example (GDC 00000)")).toBeOnTheScreen();
    expect(screen.getByText("RX-1")).toBeOnTheScreen();
    expect(screen.getByText("Example note")).toBeOnTheScreen();
    expect(screen.getByText("Course in progress — contact the practice for a repeat.")).toBeOnTheScreen();
  });

  it("opens the signed PDF through a short-lived link", async () => {
    mockParams = { id: "a1" };
    mockList.mockReturnValue(result({ data: [rx("a1")] }));
    mockPdf.mockResolvedValue({ url: "https://example.test/rx.pdf" });
    const open = jest.spyOn(Linking, "openURL").mockResolvedValue(true);
    renderScreen(<PrescriptionDetailScreen />);
    await act(async () => { fireEvent.press(screen.getByRole("button", { name: "Open your prescription PDF" })); });
    expect(mockPdf).toHaveBeenCalledWith("a1");
    expect(open).toHaveBeenCalledWith("https://example.test/rx.pdf");
  });

  it("hides the PDF action for records without one and says when a prescription is missing", () => {
    mockParams = { id: "a1" };
    mockList.mockReturnValue(result({ data: [rx("a1", { hasPdf: false, status: "completed" })] }));
    const a = renderScreen(<PrescriptionDetailScreen />);
    expect(screen.queryByRole("button", { name: "Open your prescription PDF" })).toBeNull();
    expect(screen.getByText("Completed")).toBeOnTheScreen();
    expect(screen.queryByText(/contact the practice for a repeat/)).toBeNull();
    a.unmount();

    mockParams = { id: "gone" };
    renderScreen(<PrescriptionDetailScreen />);
    expect(screen.getByText("Prescription not found")).toBeOnTheScreen();
  });
});
