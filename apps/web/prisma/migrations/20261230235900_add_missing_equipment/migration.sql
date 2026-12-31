-- AlterTable
ALTER TABLE "settings" ADD COLUMN     "missing_equipment" TEXT[] DEFAULT ARRAY[]::TEXT[],
ALTER COLUMN "avatar" DROP NOT NULL;
