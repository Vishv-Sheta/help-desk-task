/*
  Warnings:

  - You are about to drop the column `requester_email` on the `tickets` table. All the data in the column will be lost.
  - Made the column `requester_id` on table `tickets` required. This step will fail if there are existing NULL values in that column.

*/
-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_tickets" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "requester_id" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "priority" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'open',
    "created_at" TEXT NOT NULL,
    CONSTRAINT "tickets_requester_id_fkey" FOREIGN KEY ("requester_id") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_tickets" ("created_at", "description", "id", "priority", "requester_id", "status", "title") SELECT "created_at", "description", "id", "priority", "requester_id", "status", "title" FROM "tickets";
DROP TABLE "tickets";
ALTER TABLE "new_tickets" RENAME TO "tickets";
CREATE INDEX "idx_tickets_status" ON "tickets"("status");
CREATE INDEX "idx_tickets_created_at" ON "tickets"("created_at" DESC);
CREATE INDEX "tickets_requester_id_idx" ON "tickets"("requester_id");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
