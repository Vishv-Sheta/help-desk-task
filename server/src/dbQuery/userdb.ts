import { prisma } from "../config/prisma.js";

export async function getAllCustomers(search?: string) {
   const customers = await prisma.users.findMany({
    where: {
      role: "customer",
      ...(search
        ? {
            OR: [
              { name: { contains: search } },
              { email: { contains: search } },
            ],
          }
        : {}),
    },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      created_at: true,
      _count: {
        select: {
          tickets: true,
        },
      },
    },
    orderBy: {
      id: "desc",
    },
  });

  return customers.map(({ _count, ...customer }) => ({
    ...customer,
    ticketCount: _count.tickets,
  }));
}

export function getAllStaff() {
  return prisma.users.findMany({
    where: { role: "staff" },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      created_at: true,
      _count: {
        select: {
          assigned_tickets: true,
        },
      },
    },
    orderBy: {
      id: "desc",
    },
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

export function getCustomerById(id: number) {
  return prisma.users.findFirst({
    where: {
      id,
      role: "customer",
    },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      created_at: true,
    },
  });
}

export function checkForUserByEmail(email: string){
  return prisma.users.findUnique({
    where: { email: email },
  });
}

export function createUser(name: string, email: string, passwordHash: string, role: string) {
  return prisma.users.create({
      data: {
        name: name.trim(),
        email: email,
        password_hash: passwordHash,
        role: role,
        created_at: new Date().toISOString(),
      },
    });
}