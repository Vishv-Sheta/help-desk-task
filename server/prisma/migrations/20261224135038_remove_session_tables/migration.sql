/*
  Warnings:

  - You are about to drop the `AccountSession` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `MasterSession` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropForeignKey
ALTER TABLE "AccountSession" DROP CONSTRAINT "AccountSession_master_session_id_fkey";

-- DropForeignKey
ALTER TABLE "AccountSession" DROP CONSTRAINT "AccountSession_user_id_fkey";

-- DropTable
DROP TABLE "AccountSession";

-- DropTable
DROP TABLE "MasterSession";
