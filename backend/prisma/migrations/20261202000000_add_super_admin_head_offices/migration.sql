ALTER TYPE "role_name" ADD VALUE IF NOT EXISTS 'super_admin';

CREATE TABLE "head_offices" (
  "id" SERIAL NOT NULL,
  "name" VARCHAR(150) NOT NULL,
  "location" VARCHAR(255),
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "head_offices_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "head_offices_name_key" ON "head_offices"("name");

INSERT INTO "head_offices" ("name", "location")
VALUES ('Default Head Office', 'Main Office')
ON CONFLICT ("name") DO NOTHING;

ALTER TABLE "users" ADD COLUMN "head_office_id" INTEGER;
ALTER TABLE "cafes" ADD COLUMN "head_office_id" INTEGER;
ALTER TABLE "departments" ADD COLUMN "head_office_id" INTEGER;

UPDATE "users" SET "head_office_id" = (SELECT "id" FROM "head_offices" WHERE "name" = 'Default Head Office');
UPDATE "cafes" SET "head_office_id" = (SELECT "id" FROM "head_offices" WHERE "name" = 'Default Head Office');
UPDATE "departments" SET "head_office_id" = (SELECT "id" FROM "head_offices" WHERE "name" = 'Default Head Office');

ALTER TABLE "users"
  ADD CONSTRAINT "users_head_office_id_fkey" FOREIGN KEY ("head_office_id") REFERENCES "head_offices"("id") ON DELETE SET NULL ON UPDATE NO ACTION;
ALTER TABLE "cafes"
  ADD CONSTRAINT "cafes_head_office_id_fkey" FOREIGN KEY ("head_office_id") REFERENCES "head_offices"("id") ON DELETE SET NULL ON UPDATE NO ACTION;
ALTER TABLE "departments"
  ADD CONSTRAINT "departments_head_office_id_fkey" FOREIGN KEY ("head_office_id") REFERENCES "head_offices"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

DROP INDEX IF EXISTS "departments_name_key";
CREATE UNIQUE INDEX "departments_head_office_id_name_key" ON "departments"("head_office_id", "name");
