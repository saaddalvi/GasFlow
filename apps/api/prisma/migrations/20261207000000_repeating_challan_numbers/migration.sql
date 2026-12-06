-- A challan number may repeat when staff confirm it (ADR 0004). The bill ledger
-- checks that now, so the unique index gives way to a plain one that keeps looking
-- a number up fast. No rows change.

-- DropIndex
DROP INDEX "bills_one_challan_number";

-- CreateIndex
CREATE INDEX "bills_challan_number" ON "bills"("number") WHERE (type = 'dispatch' AND status = 'posted');
