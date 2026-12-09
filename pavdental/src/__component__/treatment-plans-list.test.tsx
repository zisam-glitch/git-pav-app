import { act, fireEvent, screen } from "@testing-library/react-native";
import { renderScreen } from "./test-utils";
import TreatmentPlansScreen from "@/app/(patient)/records/plans";
import TreatmentPlanDetailScreen from "@/app/(patient)/records/plans/[id]";
import { planListStatus } from "@/features/records/plan-actions";

const mockPush = jest.fn();
let mockParams: Record<string, string> = {};
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, replace: jest.fn(), back: jest.fn() }),
  useLocalSearchParams: () => mockParams,
  router: { back: jest.fn() },
}));
jest.mock("@/lib/pull-to-refresh", () => ({ usePullToRefresh: () => ({ refreshing: false, onRefresh: jest.fn() }) }));
jest.mock("expo-local-authentication", () => ({
  hasHardwareAsync: jest.fn(async () => false),
  isEnrolledAsync: jest.fn(async () => false),
  authenticateAsync: jest.fn(async () => ({ success: true })),
}));
jest.mock("@/features/auth/auth-store", () => ({ useCurrentUser: () => ({ id: "u1", firstName: "Pat", lastName: "Lee" }) }));
const mockPlans = jest.fn();
const mockSign = jest.fn();
jest.mock("@/features/hooks/use-dental-api", () => ({
  useTreatmentPlans: () => mockPlans(),
  useServices: () => ({ data: [] }),
  useSignTreatmentPlanMutation: () => ({ mutateAsync: (...a: unknown[]) => mockSign(...a) }),
  useDeclineTreatmentPlanMutation: () => ({ mutateAsync: jest.fn() }),
}));

const plan = (id: string, over: Record<string, unknown> = {}) => ({
  id, title: `Plan ${id}`, status: "proposed", totalCostPence: 31500, createdAt: "2026-11-20T10:00:00Z",
  items: [{ id: "i1", description: "White filling", code: "F2", toothNumber: 3, costPence: 12500 }],
  clinician: { fullName: "Dr Example", roleTitle: "Dentist" }, ...over,
});
const result = (over: Record<string, unknown>) => ({ data: undefined, isLoading: false, isError: false, refetch: jest.fn(), ...over });

beforeEach(() => { jest.clearAllMocks(); mockParams = {}; });

describe("planListStatus", () => {
  it("never calls a declined plan unread", () => {
    expect(planListStatus({ status: "declined" })).toBe("Declined");
    expect(planListStatus({ status: "accepted" })).toBe("Read");
    expect(planListStatus({ status: "proposed", patientSignedAt: "2026-11-21T00:00:00Z" })).toBe("Read");
    expect(planListStatus({ status: "proposed" })).toBe("Awaiting review");
  });
});

describe("Treatment plans list", () => {
  it("lists plans newest first with total and status, and opens the plan", () => {
    mockPlans.mockReturnValue(result({ data: [plan("old", { createdAt: "2026-09-02T10:00:00Z", status: "declined" }), plan("new")] }));
    renderScreen(<TreatmentPlansScreen />);
    const rows = screen.getAllByRole("button", { name: /^Plan / });
    expect(rows.map((r) => r.props.accessibilityLabel.split(",")[0])).toEqual(["Plan new", "Plan old"]);
    expect(screen.getByText("2 plans from your dental team · 1 awaiting review")).toBeOnTheScreen();
    expect(screen.getByText("Declined")).toBeOnTheScreen();
    expect(screen.getAllByText("£315.00")).toHaveLength(2);
    fireEvent.press(rows[0]);
    expect(mockPush).toHaveBeenLastCalledWith({ pathname: "/(patient)/records/plans/[id]", params: { id: "new" } });
  });

  it("separates loading, empty, initial error and a failed refresh", () => {
    mockPlans.mockReturnValue(result({ isLoading: true }));
    const a = renderScreen(<TreatmentPlansScreen />);
    expect(screen.getByLabelText("Loading treatment plans")).toBeOnTheScreen();
    expect(screen.queryByText("No treatment plans")).toBeNull();
    a.unmount();

    mockPlans.mockReturnValue(result({ data: [] }));
    const b = renderScreen(<TreatmentPlansScreen />);
    expect(screen.getByText("No treatment plans")).toBeOnTheScreen();
    b.unmount();

    const retry = jest.fn();
    mockPlans.mockReturnValue(result({ isError: true, refetch: retry }));
    const c = renderScreen(<TreatmentPlansScreen />);
    fireEvent.press(screen.getByRole("button", { name: "Try again" }));
    expect(retry).toHaveBeenCalled();
    expect(screen.queryByText("No treatment plans")).toBeNull();
    c.unmount();

    mockPlans.mockReturnValue(result({ data: [plan("p1")], isError: true }));
    renderScreen(<TreatmentPlansScreen />);
    expect(screen.getByRole("alert")).toHaveTextContent(/Showing the last update/);
    expect(screen.getByText("Plan p1")).toBeOnTheScreen();
  });
});

describe("Treatment plan detail layout", () => {
  it("lists items with UK tooth numbers and no completion percentage", () => {
    mockParams = { id: "p1" };
    mockPlans.mockReturnValue(result({ data: [plan("p1")] }));
    renderScreen(<TreatmentPlanDetailScreen />);
    expect(screen.getByText("#F2 · Tooth 16")).toBeOnTheScreen();
    expect(screen.queryByText(/%/)).toBeNull();
    expect(screen.queryByText(/authorization/i)).toBeNull();
  });

  it("uses UK tooth numbers in the confirm sheet and still confirms reading only", async () => {
    mockParams = { id: "p1", signSheet: "true" };
    mockPlans.mockReturnValue(result({ data: [plan("p1")] }));
    mockSign.mockResolvedValue({ signatureHash: "abc", signedAt: "2026-11-21T10:00:00Z" });
    renderScreen(<TreatmentPlanDetailScreen />);
    expect(screen.getByText(/White filling \(Tooth 16\)/)).toBeOnTheScreen();
    expect(screen.getByText("This is not consent to treatment")).toBeOnTheScreen();
    // The read box starts unticked; confirming needs an active tick.
    const box = screen.getByRole("checkbox", { name: "I have read this treatment plan" });
    expect(box).not.toBeChecked();
    expect(screen.getByRole("button", { name: "Tick the box to confirm" })).toBeDisabled();
    fireEvent.press(screen.getByRole("button", { name: "Tick the box to confirm" }));
    expect(mockSign).not.toHaveBeenCalled();
    fireEvent.press(box);
    await act(async () => { fireEvent.press(screen.getByRole("button", { name: "Confirm" })); });
    expect(mockSign).toHaveBeenCalledWith(expect.objectContaining({ planId: "p1", signerName: "Pat Lee" }));
    expect(screen.getByText("You've confirmed you read this plan")).toBeOnTheScreen();
    expect(screen.getByText("abc")).toBeOnTheScreen();
  });
});
