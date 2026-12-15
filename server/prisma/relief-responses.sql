BEGIN;

CREATE SCHEMA IF NOT EXISTS "relief_internal";
REVOKE ALL ON SCHEMA "relief_internal" FROM PUBLIC;

CREATE TABLE IF NOT EXISTS "relief_internal"."ReliefResponse" (
  "response_id" SERIAL PRIMARY KEY,
  "relief_id" INTEGER NOT NULL REFERENCES "public"."Relief" ("relief_id") ON DELETE CASCADE ON UPDATE CASCADE,
  "teacher_id" INTEGER NOT NULL REFERENCES "public"."User" ("user_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "decision" TEXT NOT NULL,
  "responded_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "evidence" BYTEA,
  "evidence_type" TEXT,
  CONSTRAINT "ReliefResponse_valid_decision" CHECK (
    ("decision" = 'ACCEPTED' AND "evidence" IS NULL AND "evidence_type" IS NULL)
    OR ("decision" = 'REJECTED' AND "evidence" IS NOT NULL AND "evidence_type" IS NOT NULL
        AND OCTET_LENGTH("evidence") BETWEEN 1 AND 5242880
        AND "evidence_type" IN ('application/pdf', 'image/jpeg', 'image/png', 'image/webp'))
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS "ReliefResponse_relief_id_teacher_id_key"
  ON "relief_internal"."ReliefResponse" ("relief_id", "teacher_id");
CREATE INDEX IF NOT EXISTS "ReliefResponse_teacher_id_responded_at_idx"
  ON "relief_internal"."ReliefResponse" ("teacher_id", "responded_at");

ALTER TABLE "relief_internal"."ReliefResponse" ENABLE ROW LEVEL SECURITY;

COMMIT;
