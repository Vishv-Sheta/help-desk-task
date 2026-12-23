import { prisma } from "../config/prisma.js";

type TicketStatus = "open" | "in_progress" | "resolved";
type TicketPriority = "low" | "medium" | "high";

export function getCustomerTickets( requesterId: number, status?: TicketStatus, search?: string ) {
  return prisma.tickets.findMany({
    where: {
      requester_id: requesterId,
      ...(status ? { status } : {}),
      ...(search
        ? {
            title: {
              contains: search,
            },
          }
        : {}),
    },
    orderBy: [
      { created_at: "desc" },
      { id: "desc" },
    ],
  });
}

export function getCustomerTicketById(id: number, requesterId: number) {
  return prisma.tickets.findFirst({
    where: {
      id,
      requester_id: requesterId,
    },
    include: {
      requester:{
        select:{
          name: true,
          email: true,
        }
      },
    },
  });
}

export function createAdminTicket(data: {
  requesterId: number;
  title: string;
  description: string;
  priority: TicketPriority;
}) {
  return prisma.tickets.create({
    data: {
      requester_id: data.requesterId,
      title: data.title,
      description: data.description,
      priority: data.priority,
      status: "open",
      created_at: new Date().toISOString(),
    },
  });
}

export function createCustomerTicket(data: {
  requesterId: number;
  title: string;
  description: string;
  priority: TicketPriority;
  status?: TicketStatus;
  created_at?: string;
}) {
  return prisma.tickets.create({
    data: {
      requester_id: data.requesterId,
      title: data.title,
      description: data.description,
      priority: data.priority,
      status: data.status ?? "open",
      created_at: data.created_at ?? new Date().toISOString(),
    },
  });
}

export function updateTicketStatus(id: number, status: TicketStatus) {
  return prisma.tickets.update({
    where: { id },
    data: { status },
    include: {
      requester:{
        select:{
          name: true,
          email: true,
        }
      },
      comments: {
        orderBy: [
          { created_at: "desc" },
          { id: "desc" },
        ],
      },
    },
  });
}

export function getAdminTicketById(customerId: number, ticketId: number) {
  return prisma.tickets.findFirst({
    where: {
      id: ticketId,
      requester_id: customerId,
    },
    include: {
      requester:{
        select:{
          name: true,
          email: true,
        }
      },
      comments: {
        orderBy: [
          { created_at: "desc" },
          { id: "desc" },
        ],
      },
    },
  });
}

export function createAdminComment(ticketId: number, content: string) {
  return prisma.comments.create({
    data: {
      ticket_id: ticketId,
      content,
      commenter: "support_staff",
      created_at: new Date().toISOString(),
    },
  });
}

export function seedTicket(requesterId: number, title: string) {
  return prisma.tickets.findFirst({
    where: {
      requester_id: requesterId,
      title: title,
    },
  });
}