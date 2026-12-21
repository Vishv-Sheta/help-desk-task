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