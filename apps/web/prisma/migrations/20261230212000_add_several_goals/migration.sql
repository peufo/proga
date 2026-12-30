-- DropIndex
DROP INDEX "goals_owner_id_key";

-- AlterTable
ALTER TABLE "goals" ADD COLUMN     "deleted_at" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "results" ADD COLUMN     "goal_id" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "goals_owner_id_step_id_key" ON "goals"("owner_id", "step_id");

