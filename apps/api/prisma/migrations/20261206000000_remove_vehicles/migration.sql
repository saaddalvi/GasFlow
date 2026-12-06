-- DropForeignKey
ALTER TABLE "bills" DROP CONSTRAINT "bills_vehicle_id_fkey";

-- AlterTable
ALTER TABLE "bills" DROP COLUMN "vehicle_id";

-- DropTable
DROP TABLE "vehicles";
