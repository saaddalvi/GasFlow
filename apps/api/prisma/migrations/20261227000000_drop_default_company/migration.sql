-- The API now names the company of every party it adds, so the default that stood
-- in for it goes. A customer with no company is refused by the check on parties.
-- No rows change.

-- AlterTable
ALTER TABLE "parties" ALTER COLUMN "company_id" DROP DEFAULT;
