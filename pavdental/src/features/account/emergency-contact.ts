import { emergencyContactSchema, type EmergencyContactFormData } from "./account-schemas";

// The profile API returns the contact as { name, phone, relationship,
// alternativePhone } and takes it back as flat emergencyContact* fields
// (backend/src/routes/patients.ts).

interface ProfileLike {
  emergencyContact?: {
    name?: string | null;
    phone?: string | null;
    relationship?: string | null;
    alternativePhone?: string | null;
  } | null;
}

const RELATIONSHIPS = emergencyContactSchema.shape.relationship.options;

export function emergencyContactFromProfile(profile: ProfileLike | null | undefined): Partial<EmergencyContactFormData> {
  const contact = profile?.emergencyContact;
  const relationship = RELATIONSHIPS.find((r) => r === contact?.relationship);
  return {
    name: contact?.name || "",
    phone: contact?.phone || "",
    // Left unset when none is saved, so the form never claims one.
    relationship,
    alternativePhone: contact?.alternativePhone || "",
  };
}

export function emergencyContactPayload(form: EmergencyContactFormData) {
  return {
    emergencyContactName: form.name.trim(),
    emergencyContactPhone: form.phone.trim(),
    emergencyContactRelationship: form.relationship,
    emergencyContactAlternativePhone: form.alternativePhone?.trim() || null,
  };
}
