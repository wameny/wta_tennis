-- AlterTable
ALTER TABLE "users" ADD COLUMN     "deleted_at" TIMESTAMP(6);

-- CreateIndex
CREATE INDEX "idx_users_deleted_at" ON "users"("deleted_at");
