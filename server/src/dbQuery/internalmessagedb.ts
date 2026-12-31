
import { prisma } from "../config/prisma.js";

export async function getInternalMessages(ticketId: number) {
  return prisma.internal_messages.findMany({
    where: { ticket_id: ticketId },
    include: {
      sender: {
        select: {
          id: true,
          name: true,
          role: true,
        },
      },
    },
    orderBy: [
      { created_at: "asc" },
      { id: "asc" },
    ],
  });
}

export async function createInternalMessage(ticketId: number, senderId: number, content: string) {
  return prisma.internal_messages.create({
    data: {
      ticket_id: ticketId,
      sender_id: senderId,
      content,
      created_at: new Date().toISOString(),
    },
    include: {
      sender: {
        select: {
          id: true,
          name: true,
          role: true,
        },
      },
    },
  });
}
