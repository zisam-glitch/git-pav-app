import { EMERGENCY_CONTACT_RELATIONSHIPS, updatePatientProfileSchema } from "../schemas/patients";

// The app saves the emergency contact's relationship and a second number with
// the rest of the contact. The schema is strict, so each key has to be named.
describe("updatePatientProfileSchema: emergency contact", () => {
  it("accepts the relationship and alternative phone the app sends", () => {
    const result = updatePatientProfileSchema.safeParse({
      emergencyContactName: "Sam Example",
      emergencyContactPhone: "+44 7700 900456",
      emergencyContactRelationship: "Friend",
      emergencyContactAlternativePhone: "+44 20 7946 0000",
    });
    expect(result.success).toBe(true);
  });

  it("lets the alternative phone be cleared", () => {
    expect(updatePatientProfileSchema.safeParse({ emergencyContactAlternativePhone: null }).success).toBe(true);
  });

  it("only takes the relationships the app offers", () => {
    for (const relationship of EMERGENCY_CONTACT_RELATIONSHIPS) {
      expect(updatePatientProfileSchema.safeParse({ emergencyContactRelationship: relationship }).success).toBe(true);
    }
    expect(updatePatientProfileSchema.safeParse({ emergencyContactRelationship: "Neighbour" }).success).toBe(false);
  });

  it("still rejects keys it doesn't know", () => {
    expect(updatePatientProfileSchema.safeParse({ emergencyContactNickname: "Sam" }).success).toBe(false);
  });
});
