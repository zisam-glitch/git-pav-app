-- The emergency contact's relationship to the patient and a second number,
-- which the app's emergency contact form already collects. Two nullable
-- columns, additive and safe with the previous release still running
-- (docs/completion/migrations.md rule 3). No backfill.
ALTER TABLE "patient_profiles" ADD COLUMN     "emergency_contact_relationship" VARCHAR(40),
ADD COLUMN     "emergency_contact_alternative_phone" VARCHAR(32);
