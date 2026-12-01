-- AlterTable
-- Additive and nullable: rows without it read as an earlier week (empty).
ALTER TABLE "oral_health_metrics" ADD COLUMN     "weekly_brushing_week_of" DATE;
