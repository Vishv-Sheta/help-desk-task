import { prisma } from "../config/prisma.js";

type TicketStatus = "open" | "in_progress" | "resolved";
type TicketPriority = "low" | "medium" | "high";

export function getAllTickets(status?: TicketStatus, search?: string) {
  return prisma.tickets.findMany({
    where: {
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

export function getTicketById(id: number) {
  return prisma.tickets.findUnique({
    where: { id },
  });
}

export function getCustomerTicketById(id: number, requesterId: number) {
  return prisma.tickets.findFirst({
    where: {
      id,
      requester_id: requesterId,
    },
  });
}

export function createTicket(data: {
  title: string;
  description: string;
  requesterEmail: string;
  priority: TicketPriority;
}) {
  return prisma.tickets.create({
    data: {
      title: data.title,
      description: data.description,
      requester_email: data.requesterEmail,
      priority: data.priority,
      status: "open",
      created_at: new Date().toISOString(),
    },
  });
}


export function createAdminTicket(data: {
  requesterId: number;
  requesterEmail: string;
  title: string;
  description: string;
  priority: TicketPriority;
}) {
  return prisma.tickets.create({
    data: {
      requester_id: data.requesterId,
      requester_email: data.requesterEmail,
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
  requesterEmail: string;
  title: string;
  description: string;
  priority: TicketPriority;
}) {
  return prisma.tickets.create({
    data: {
      requester_id: data.requesterId,
      requester_email: data.requesterEmail,
      title: data.title,
      description: data.description,
      priority: data.priority,
      status: "open",
      created_at: new Date().toISOString(),
    },
  });
}

export function updateTicketStatus(id: number, status: TicketStatus) {
  return prisma.tickets.update({
    where: { id },
    data: { status },
  });
}