-- Which opening of a form each bill was saved from, so that one sent again is not
-- saved again. Bills already saved have neither, and no rows change.

-- AlterTable
ALTER TABLE "bills" ADD COLUMN "submission_hash" TEXT,
ADD COLUMN "submission_id" UUID;

-- CreateIndex
CREATE UNIQUE INDEX "bills_submission_id_key" ON "bills"("submission_id");
