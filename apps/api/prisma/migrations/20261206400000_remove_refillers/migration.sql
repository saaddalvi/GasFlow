-- Refillers are no longer parties (ADR 0003). The agency keeps its refiller trade
-- on paper, so there are no sends to or returns from a refiller, and cylinders
-- away at the refiller count as at the shop. The existing refiller data is dummy
-- data. Prisma runs this migration in one transaction.

-- Deletes the bills of the two removed types and any naming a refiller, as a write-off
-- from one does, with their allocations, revisions and lines, then the refillers.
DO $$
DECLARE
  doomed uuid[];
BEGIN
  SELECT coalesce(array_agg("id"), '{}') INTO doomed FROM "bills"
  WHERE "type" IN ('send_to_refiller', 'return_from_refiller')
     OR "from_party_id" IN (SELECT "id" FROM "parties" WHERE "type" = 'refiller')
     OR "to_party_id" IN (SELECT "id" FROM "parties" WHERE "type" = 'refiller');

  DELETE FROM "allocations"
  WHERE "clearing_line_id" IN (SELECT "id" FROM "bill_lines" WHERE "bill_id" = ANY (doomed))
     OR "cleared_line_id" IN (SELECT "id" FROM "bill_lines" WHERE "bill_id" = ANY (doomed));
  DELETE FROM "bill_revisions" WHERE "bill_id" = ANY (doomed);
  DELETE FROM "bill_lines" WHERE "bill_id" = ANY (doomed);
  DELETE FROM "bills" WHERE "id" = ANY (doomed);
  DELETE FROM "parties" WHERE "type" = 'refiller';
END $$;

-- Whatever names the bill type must go before the type is made again, and come
-- back after. The slip number per refiller is gone for good.
DROP INDEX "bills_one_slip_number_per_refiller";
DROP INDEX "bills_one_challan_number";
DROP INDEX "bills_one_opening_stock_per_party";
ALTER TABLE "bills" DROP CONSTRAINT "bills_refiller_on_refiller_returns";
ALTER TABLE "bills" DROP CONSTRAINT "bills_slip_number_on_customer_returns";
ALTER TABLE "bills" DROP CONSTRAINT "bills_reason_on_write_offs";
ALTER TABLE "bills" DROP CONSTRAINT "bills_add_cylinders_receiver";
ALTER TABLE "bills" DROP CONSTRAINT "bills_add_cylinders_from_no_one";
ALTER TABLE "bills" DROP CONSTRAINT "bills_write_off_sides";
ALTER TABLE "bills" DROP CONSTRAINT "bills_challan_on_returns_only";

-- The bill type loses send to refiller and return from refiller.
ALTER TYPE "bill_type" RENAME TO "bill_type_old";
CREATE TYPE "bill_type" AS ENUM ('opening_stock', 'dispatch', 'return_from_customer', 'add_cylinders', 'write_off');
ALTER TABLE "bills" ALTER COLUMN "type" TYPE "bill_type" USING ("type"::text::"bill_type");
DROP TYPE "bill_type_old";

CREATE UNIQUE INDEX "bills_one_opening_stock_per_party" ON "bills"("to_party_id") WHERE (type = 'opening_stock' AND status = 'posted');
-- Challan numbers are unique among posted dispatch bills only.
CREATE UNIQUE INDEX "bills_one_challan_number" ON "bills"("number") WHERE (type = 'dispatch' AND status = 'posted');
ALTER TABLE "bills" ADD CONSTRAINT "bills_slip_number_on_customer_returns" CHECK ("type" = 'return_from_customer' OR "slip_number" IS NULL);
ALTER TABLE "bills" ADD CONSTRAINT "bills_reason_on_write_offs" CHECK (("type" = 'write_off') = ("write_off_reason" IS NOT NULL));
ALTER TABLE "bills" ADD CONSTRAINT "bills_add_cylinders_receiver" CHECK ("type" <> 'add_cylinders' OR "to_party_id" IS NOT NULL);
ALTER TABLE "bills" ADD CONSTRAINT "bills_add_cylinders_from_no_one" CHECK ("type" <> 'add_cylinders' OR "from_party_id" IS NULL);
ALTER TABLE "bills" ADD CONSTRAINT "bills_write_off_sides" CHECK ("type" <> 'write_off' OR ("from_party_id" IS NOT NULL AND "to_party_id" IS NULL));
ALTER TABLE "bills" ADD CONSTRAINT "bills_challan_on_returns_only" CHECK ("challan_id" IS NULL OR "type" = 'return_from_customer');

-- The party type loses refiller. The index naming a party type is made again.
DROP INDEX "parties_one_shop";
ALTER TYPE "party_type" RENAME TO "party_type_old";
CREATE TYPE "party_type" AS ENUM ('shop', 'customer');
ALTER TABLE "parties" ALTER COLUMN "type" TYPE "party_type" USING ("type"::text::"party_type");
DROP TYPE "party_type_old";
CREATE UNIQUE INDEX "parties_one_shop" ON "parties"("type") WHERE (type = 'shop');
