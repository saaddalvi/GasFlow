-- Every customer belongs to one company (ADR 0005). The first is made here, and
-- takes every customer there is. The shop belongs to none. No bill changes.

-- CreateTable
CREATE TABLE "companies" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "name" CITEXT NOT NULL,

    CONSTRAINT "companies_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "companies_name_key" ON "companies"("name");

-- The seed makes the same company, with the same id, if there is none.
INSERT INTO "companies" ("id", "name") VALUES ('5c3e9a70-2b1d-4f6e-8a47-000000000001', 'Company A');

-- The column comes with no default, which would put the shop in the company too.
ALTER TABLE "parties" ADD COLUMN "company_id" UUID;
UPDATE "parties" SET "company_id" = '5c3e9a70-2b1d-4f6e-8a47-000000000001' WHERE "type" = 'customer';

-- CreateIndex
CREATE INDEX "parties_company_id_idx" ON "parties"("company_id");

-- AddForeignKey
ALTER TABLE "parties" ADD CONSTRAINT "parties_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- The API that still runs while this is deployed adds parties with no company.
-- A later migration drops the default.
ALTER TABLE "parties" ALTER COLUMN "company_id" SET DEFAULT '5c3e9a70-2b1d-4f6e-8a47-000000000001'::uuid;
ALTER TABLE "parties" ADD CONSTRAINT "parties_company_unless_shop" CHECK (("type" = 'shop') = ("company_id" IS NULL));
