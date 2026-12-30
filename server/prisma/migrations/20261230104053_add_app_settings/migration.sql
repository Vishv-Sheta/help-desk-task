-- CreateTable
CREATE TABLE "AppSettings" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "application_name" TEXT NOT NULL DEFAULT 'Mini Help Desk',
    "support_email" TEXT,
    "default_ticket_priority" TEXT NOT NULL DEFAULT 'medium',
    "customer_ticket_editing" BOOLEAN NOT NULL DEFAULT true,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AppSettings_pkey" PRIMARY KEY ("id")
);
