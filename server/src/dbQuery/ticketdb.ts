import { prisma } from "../config/prisma.js";
import { TicketStatus, TicketPriority } from "../types.js";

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
      assigned_staff_id: null,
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

export function updateTicketStatusByStaff(id: number, staffId: number, status: TicketStatus) {
  return prisma.tickets.updateMany({
    where: {
      id,
      assigned_staff_id: staffId,
    },
    data: { status },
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
      resolver:{
        select:{
          id: true,
          name: true,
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

export function getUnassignedTickets(staffId: number) {
  return prisma.tickets.findMany({
    where: {
      assigned_staff_id: null,
      requester_id: {
        not: staffId,
      },
      status: {
        in: ["open", "in_progress"],
      },
    },
    include: {
      requester: {
        select: {
          id: true,
          name: true,
          email: true,
        },
      },
    },
    orderBy: [
      { created_at: "desc" },
      { id: "desc" },
    ],
  });
}

export function getUnassignedTicketById(ticketId: number, staffId: number) {
  return prisma.tickets.findFirst({
    where: {
      id: ticketId,
      assigned_staff_id: null,
      requester_id: {
        not: staffId,
      },
      status: {
        in: ["open", "in_progress"],
      },
    },
    include: {
      requester: {
        select: {
          id: true,
          name: true,
          email: true,
        },
      },
      comments: {
        orderBy: [
          { created_at: "asc" },
          { id: "asc" },
        ],
      },
    },
  });
}

export function assignStaffToTicket(ticketId: number, staffId: number) {
  return prisma.tickets.updateMany({
    where: {
      id: ticketId,
      assigned_staff_id: null,
      requester_id: {
        not: staffId,
      },
      status: {
        in: ["open", "in_progress"],
      },
    },
    data: {
      assigned_staff_id: staffId,
    },
  });
}

export function getTicketById(ticketId: number) {
  return prisma.tickets.findUnique({
    where: { id: ticketId },
  });
}

export function getTicketByIdWithRequester(ticketId: number) {
  return prisma.tickets.findUnique({
      where: { id: ticketId },
      include: {
        requester: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
    });
}

export function getAssignedTickets(staffId: number) {
  return prisma.tickets.findMany({
    where: {
      assigned_staff_id: staffId,
    },
    include: {
      requester: {
        select: {
          id: true,
          name: true,
          email: true,
        },
      },
    },
    orderBy: {
      created_at: "desc",
    },
  });
}

export function getAssignedCustomerTicketById(id: number, staffId: number) {
  return prisma.tickets.findFirst({
    where: {
      id,
      assigned_staff_id: staffId,
    },
    include: {
      requester:{
        select:{
          id: true,
          name: true,
          email: true,
        },
      },
      comments: {
        orderBy: {
          created_at: "desc",
        },
      },
    },
  });
}

export function getAllAdminTickets() {
  return prisma.tickets.findMany({
    include: {
      requester: {
        select: {
          id: true,
          name: true,
          email: true,
        },
      },
    },
    orderBy: [
      { created_at: "desc" },
      { id: "desc" },
    ],
  });
}


export function getStaffAssignedTickets(staffId: number) {
  return prisma.tickets.findMany({
    where: { assigned_staff_id: staffId },
    include: {
      requester: {
        select: {
          id: true,
          name: true,
          email: true,
        },
      },
    },
    orderBy: [
      { created_at: "desc" },
      { id: "desc" },
    ],
  });
}

export async function updateCustomerTicket(ticketId: number, requesterId: number, title: string, description: string, priority: TicketPriority) {
  const result = await prisma.tickets.updateMany({
    where: {
      id: ticketId,
      requester_id: requesterId,
      status: "open",
    },
    data: {
      title,
      description,
      priority,
    },
  });

  if (result.count === 0) {
    return null;
  }

  return getCustomerTicketById(ticketId, requesterId);
}

export async function getSharedTickets(staffId: number) {
  return prisma.tickets.findMany({
    where: {
      participants: {
        some: { staff_id: staffId },
      },
      assigned_staff_id: { not: staffId },
      status: { not: "resolved" },
    },
    include: {
      requester: {
        select: {
          id: true,
          name: true,
          email: true,
        },
      },
      resolver: {
        select: {
          id: true,
          name: true,
        },
      },
      comments: true,
    },
    orderBy: { created_at: "desc" },
  });
}

export function getSharedTicketById(ticketId: number) {
  return prisma.tickets.findUnique({
    where: { id: ticketId },
    include: {
      requester: {
        select: { id: true, name: true, email: true },
      },
      resolver: {
        select: { id: true, name: true },
      },
      comments: true,
    },
  });
}