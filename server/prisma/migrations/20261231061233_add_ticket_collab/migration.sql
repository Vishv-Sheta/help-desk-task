-- CreateTable
CREATE TABLE "ticket_staff" (
    "id" SERIAL NOT NULL,
    "ticket_id" INTEGER NOT NULL,
    "staff_id" INTEGER NOT NULL,
    "added_by" INTEGER NOT NULL,
    "created_at" TEXT NOT NULL,

    CONSTRAINT "ticket_staff_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "internal_messages" (
    "id" SERIAL NOT NULL,
    "ticket_id" INTEGER NOT NULL,
    "sender_id" INTEGER NOT NULL,
    "content" TEXT NOT NULL,
    "created_at" TEXT NOT NULL,

    CONSTRAINT "internal_messages_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ticket_staff_staff_id_idx" ON "ticket_staff"("staff_id");

-- CreateIndex
CREATE UNIQUE INDEX "ticket_staff_ticket_id_staff_id_key" ON "ticket_staff"("ticket_id", "staff_id");

-- CreateIndex
CREATE INDEX "internal_messages_ticket_id_created_at_idx" ON "internal_messages"("ticket_id", "created_at");

-- CreateIndex
CREATE INDEX "internal_messages_sender_id_idx" ON "internal_messages"("sender_id");

-- AddForeignKey
ALTER TABLE "ticket_staff" ADD CONSTRAINT "ticket_staff_ticket_id_fkey" FOREIGN KEY ("ticket_id") REFERENCES "tickets"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ticket_staff" ADD CONSTRAINT "ticket_staff_staff_id_fkey" FOREIGN KEY ("staff_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "internal_messages" ADD CONSTRAINT "internal_messages_ticket_id_fkey" FOREIGN KEY ("ticket_id") REFERENCES "tickets"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "internal_messages" ADD CONSTRAINT "internal_messages_sender_id_fkey" FOREIGN KEY ("sender_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
