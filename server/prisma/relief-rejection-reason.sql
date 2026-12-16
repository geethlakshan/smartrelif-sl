ALTER TABLE "relief_internal"."ReliefResponse"
  ADD COLUMN IF NOT EXISTS "rejection_reason" VARCHAR(500)
  CHECK ("rejection_reason" IS NULL OR "decision" = 'REJECTED');
