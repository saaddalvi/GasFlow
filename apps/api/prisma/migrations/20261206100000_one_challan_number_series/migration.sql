-- The agency's own paper is a challan, with no paper kind. Dispatches and sends to
-- a refiller share one series of challan numbers.

-- Refuse the change if two posted challans would end up with one number.
DO $$
DECLARE
  clash text;
BEGIN
  SELECT string_agg(DISTINCT number::text, ', ') INTO clash
  FROM (
    SELECT number FROM "bills"
    WHERE "type" IN ('dispatch', 'send_to_refiller') AND "status" = 'posted'
    GROUP BY number HAVING count(*) > 1
  ) clashes;
  IF clash IS NOT NULL THEN
    RAISE EXCEPTION 'Posted challans share these numbers, so they cannot join one series: %', clash;
  END IF;
END $$;

-- DropIndex
DROP INDEX "bills_one_number_per_paper_kind";

-- DropCheck
ALTER TABLE "bills" DROP CONSTRAINT "bills_paper_kind_on_paper_bills";

-- AlterTable
ALTER TABLE "bills" DROP COLUMN "paper_kind";

-- DropEnum
DROP TYPE "paper_kind";

-- CreateIndex
CREATE UNIQUE INDEX "bills_one_challan_number" ON "bills"("number") WHERE (type IN ('dispatch', 'send_to_refiller') AND status = 'posted');
