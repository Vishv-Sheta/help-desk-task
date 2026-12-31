import { prisma } from "../config/prisma.js";

export async function getTicketParticipants(ticketId: number) {
  return prisma.ticket_staff.findMany({
    where: { ticket_id: ticketId },
    include: {
      staff: {
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          is_active: true,
        },
      },
    },
    orderBy: { created_at: "asc" },
  });
}

export async function addTicketParticipant(ticketId: number, staffId: number, addedBy: number) {
  return prisma.ticket_staff.create({
    data: {
      ticket_id: ticketId,
      staff_id: staffId,
      added_by: addedBy,
      created_at: new Date().toISOString(),
    },
    include: {
      staff: {
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
        },
      },
    },
  });
}

export async function removeTicketParticipant(ticketId: number, staffId: number) {
  return prisma.ticket_staff.delete({
    where: {
      ticket_id_staff_id: {
        ticket_id: ticketId,
        staff_id: staffId,
      },
    },
  });
}