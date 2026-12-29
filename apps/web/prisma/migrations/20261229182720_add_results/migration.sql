-- CreateEnum
CREATE TYPE "feedback" AS ENUM ('easy', 'good', 'failure');

-- CreateTable
CREATE TABLE "results" (
    "id" UUID NOT NULL,
    "owner_id" UUID NOT NULL,
    "exercise_id" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "sets" INTEGER[],
    "target" INTEGER,
    "feedback" "feedback",
    "light" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "results_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "declared_steps" (
    "id" UUID NOT NULL,
    "owner_id" UUID NOT NULL,
    "step_id" TEXT NOT NULL,
    "declared_on" DATE NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "declared_steps_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "goals" (
    "id" UUID NOT NULL,
    "owner_id" UUID NOT NULL,
    "step_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "goals_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "results_owner_id_date_idx" ON "results"("owner_id", "date");

-- CreateIndex
CREATE UNIQUE INDEX "declared_steps_owner_id_step_id_key" ON "declared_steps"("owner_id", "step_id");

-- CreateIndex
CREATE UNIQUE INDEX "goals_owner_id_key" ON "goals"("owner_id");

-- AddForeignKey
ALTER TABLE "results" ADD CONSTRAINT "results_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "declared_steps" ADD CONSTRAINT "declared_steps_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "goals" ADD CONSTRAINT "goals_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

