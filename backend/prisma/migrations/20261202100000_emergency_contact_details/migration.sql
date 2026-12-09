-- How the emergency contact relates to the patient, and a second number for
-- them. The app has always asked for both; the server had nowhere to keep them
-- and rejected the save. Nullable columns, additive and safe with the previous
-- release still running (docs/completion/migrations.md rule 3). No backfill.
ALTER TABLE "patient_profiles" ADD COLUMN     "emergency_contact_relationship" VARCHAR(40),
ADD COLUMN     "emergency_contact_alternative_phone" VARCHAR(32);
