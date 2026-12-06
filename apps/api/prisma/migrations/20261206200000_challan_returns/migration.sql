-- AlterTable
ALTER TABLE "bills" ADD COLUMN "challan_id" UUID;

-- CreateIndex
CREATE UNIQUE INDEX "bills_challan_id_key" ON "bills"("challan_id");

-- AddForeignKey
ALTER TABLE "bills" ADD CONSTRAINT "bills_challan_id_fkey" FOREIGN KEY ("challan_id") REFERENCES "bills"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Prisma cannot describe this, so it is written by hand. Only a return from a
-- customer is written on a challan.
ALTER TABLE "bills" ADD CONSTRAINT "bills_challan_on_returns_only" CHECK (
  "challan_id" IS NULL OR "type" = 'return_from_customer'
);
