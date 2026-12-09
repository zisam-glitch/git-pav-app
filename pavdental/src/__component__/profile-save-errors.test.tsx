import { updatePatientProfile } from "@/features/records/records-api";

const mockAuthFetch = jest.fn();
jest.mock("@/features/auth/auth-api", () => ({
  apiUrl: (p: string) => `https://x.test${p}`,
  authFetch: (...a: unknown[]) => mockAuthFetch(...a),
}));

const reply = (status: number, body: unknown) => Promise.resolve({ ok: status < 400, status, json: () => Promise.resolve(body) });

describe("saving the profile", () => {
  it("passes on the server's own sentence", async () => {
    mockAuthFetch.mockReturnValue(reply(422, { error: "Patients under 16 need a parent or guardian to add them from the guardian's account." }));
    await expect(updatePatientProfile("u1", { dob: "2015-01-01" })).rejects.toThrow("Patients under 16 need a parent or guardian");
  });

  it("hides the generic schema message and a body that isn't JSON", async () => {
    mockAuthFetch.mockReturnValue(reply(400, { error: "Invalid request body", issues: [] }));
    await expect(updatePatientProfile("u1", {})).rejects.toThrow("Could not save your changes. Please try again.");
    mockAuthFetch.mockReturnValue(Promise.resolve({ ok: false, status: 502, json: () => Promise.reject(new Error("not json")) }));
    await expect(updatePatientProfile("u1", {})).rejects.toThrow("Could not save your changes. Please try again.");
  });
});
