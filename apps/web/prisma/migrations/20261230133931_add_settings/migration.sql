-- CreateTable
CREATE TABLE "settings" (
    "id" UUID NOT NULL,
    "owner_id" UUID NOT NULL,
    "avatar" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "settings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "settings_owner_id_key" ON "settings"("owner_id");

-- AddForeignKey
ALTER TABLE "settings" ADD CONSTRAINT "settings_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

