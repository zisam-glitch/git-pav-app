import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import { renderScreen } from "./test-utils";
import OdontogramEditor from "@/app/(clinician)/odontogram-editor";

jest.mock("expo-router", () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: jest.fn() }),
  useLocalSearchParams: () => ({ patientId: "p1", patientName: "Pat Example" }),
}));

const mockUpdateOdontogram = jest.fn();
jest.mock("@/features/records/records-api", () => ({
  fetchOdontogram: jest.fn().mockResolvedValue([{ toothNumber: 8, condition: "decay", notes: null }]),
  fetchOdontogramHistory: jest.fn().mockResolvedValue([]),
  updateOdontogram: (...a: unknown[]) => mockUpdateOdontogram(...a),
}));

beforeEach(() => jest.clearAllMocks());

it("selects a tooth from the grid, changes its condition and saves the chart", async () => {
  mockUpdateOdontogram.mockResolvedValue(undefined);
  renderScreen(<OdontogramEditor />);

  const tooth = await screen.findByLabelText("Tooth 11, decay");
  fireEvent.press(tooth);
  await waitFor(() => expect(screen.getByLabelText("Tooth 11, decay").props.accessibilityState).toMatchObject({ selected: true }));
  expect(screen.getByRole("header", { name: "Tooth 11 details" })).toBeTruthy();

  fireEvent.press(screen.getByRole("radio", { name: "Filled" }));
  await waitFor(() => expect(screen.getByLabelText("Tooth 11, filled")).toBeTruthy());

  fireEvent.press(screen.getByRole("button", { name: "Save dental chart" }));
  await waitFor(() => expect(mockUpdateOdontogram).toHaveBeenCalled());
  const payload = mockUpdateOdontogram.mock.calls[0][1] as Array<{ toothNumber: number; condition: string }>;
  expect(payload.find((t) => t.toothNumber === 8)?.condition).toBe("filled");
});
