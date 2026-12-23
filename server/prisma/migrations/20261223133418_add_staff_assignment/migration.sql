-- AlterTable
ALTER TABLE "tickets" ADD COLUMN     "assigned_staff_id" INTEGER;

-- CreateIndex
CREATE INDEX "tickets_assigned_staff_id_idx" ON "tickets"("assigned_staff_id");

-- AddForeignKey
ALTER TABLE "tickets" ADD CONSTRAINT "tickets_assigned_staff_id_fkey" FOREIGN KEY ("assigned_staff_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
