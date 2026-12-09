import { updatePatientProfileSchema } from "../schemas/patients";

// The app's emergency contact form (pavdental/src/features/account/emergency-contact.ts)
// sends the relationship and a second number with the name and phone. The profile
// schema is strict, so a field it doesn't list fails the whole save.
describe("profile update: emergency contact", () => {
  const fromApp = {
    emergencyContactName: "Synthetic Contact",
    emergencyContactPhone: "07700 900000",
    emergencyContactRelationship: "Parent / Guardian",
    emergencyContactAlternativePhone: null,
  };

  it("accepts what the app's form sends", () => {
    expect(updatePatientProfileSchema.safeParse(fromApp).success).toBe(true);
    expect(updatePatientProfileSchema.safeParse({ ...fromApp, emergencyContactAlternativePhone: "07700 900001" }).success).toBe(true);
  });

  it("accepts every relationship the app offers", () => {
    for (const relationship of ["Spouse / Partner", "Parent / Guardian", "Sibling", "Child", "Friend", "Other"]) {
      expect(updatePatientProfileSchema.safeParse({ ...fromApp, emergencyContactRelationship: relationship }).success).toBe(true);
    }
  });

  it("rejects a relationship outside the list and an overlong second number", () => {
    expect(updatePatientProfileSchema.safeParse({ ...fromApp, emergencyContactRelationship: "Neighbour" }).success).toBe(false);
    expect(updatePatientProfileSchema.safeParse({ ...fromApp, emergencyContactAlternativePhone: "0".repeat(33) }).success).toBe(false);
  });

  it("still rejects fields it doesn't know", () => {
    expect(updatePatientProfileSchema.safeParse({ ...fromApp, emergencyContactEmail: "x@example.test" }).success).toBe(false);
  });
});
