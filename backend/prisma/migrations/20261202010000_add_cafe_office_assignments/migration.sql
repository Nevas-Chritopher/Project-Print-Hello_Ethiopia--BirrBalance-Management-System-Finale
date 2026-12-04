CREATE TABLE "cafe_office_assignments" (
  "cafe_id" INTEGER NOT NULL,
  "head_office_id" INTEGER NOT NULL,
  CONSTRAINT "cafe_office_assignments_pkey" PRIMARY KEY ("cafe_id", "head_office_id")
);

CREATE INDEX "idx_cafe_office_assignments_office" ON "cafe_office_assignments"("head_office_id");

ALTER TABLE "cafe_office_assignments"
  ADD CONSTRAINT "cafe_office_assignments_cafe_id_fkey"
  FOREIGN KEY ("cafe_id") REFERENCES "cafes"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

ALTER TABLE "cafe_office_assignments"
  ADD CONSTRAINT "cafe_office_assignments_head_office_id_fkey"
  FOREIGN KEY ("head_office_id") REFERENCES "head_offices"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

INSERT INTO "cafe_office_assignments" ("cafe_id", "head_office_id")
SELECT "id", "head_office_id" FROM "cafes" WHERE "head_office_id" IS NOT NULL
ON CONFLICT DO NOTHING;
