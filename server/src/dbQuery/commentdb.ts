import { prisma } from "../config/prisma.js";

export function getCommentsByTicketId(ticketId: number) {
  return prisma.comments.findMany({
    where: { ticket_id: ticketId },
    orderBy: [
      { created_at: "desc" },
      { id: "desc" },
    ],
  });
}

export function createComment(ticketId: number, content: string, commenter: string, created_at?: string) {
  return prisma.comments.create({
    data: {
      ticket_id: ticketId,
      content,
      commenter,
      created_at: created_at ?? new Date().toISOString(),
    },
  });
}

export function seedComment(ticketId: number, content: string, commenter: string) {
  return prisma.comments.findFirst({
    where: {
      ticket_id: ticketId,
      content: content,
      commenter: commenter,
    },
  });
}