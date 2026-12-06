-- Suppliers are no longer parties (ADR 0003). Cylinders added come from no one,
-- and the notes may say where. The existing suppliers are dummy data.

-- A bill that adds cylinders keeps counting, naming no one in place of its supplier.
UPDATE "bills" SET "from_party_id" = NULL
WHERE "from_party_id" IN (SELECT "id" FROM "parties" WHERE "type" = 'supplier');

-- Earlier versions of those bills name no one either, so that they can still be read.
UPDATE "bill_revisions" SET "content" = jsonb_set("content", '{from}', 'null')
WHERE "content" -> 'from' ->> 'type' = 'supplier';

DELETE FROM "parties" WHERE "type" = 'supplier';

-- Cylinders added come from no one.
ALTER TABLE "bills" ADD CONSTRAINT "bills_add_cylinders_from_no_one" CHECK ("type" <> 'add_cylinders' OR "from_party_id" IS NULL);

-- The party type loses supplier. The index naming a party type is made again on the new one.
DROP INDEX "parties_one_shop";
ALTER TYPE "party_type" RENAME TO "party_type_old";
CREATE TYPE "party_type" AS ENUM ('shop', 'customer', 'refiller');
ALTER TABLE "parties" ALTER COLUMN "type" TYPE "party_type" USING ("type"::text::"party_type");
DROP TYPE "party_type_old";
CREATE UNIQUE INDEX "parties_one_shop" ON "parties"("type") WHERE (type = 'shop');
