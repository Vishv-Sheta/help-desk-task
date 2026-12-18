import { prisma } from "../config/prisma.js";

export function getAllCustomers(search?: string) {
  return prisma.users.findMany({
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
    },
    orderBy: {
      id: "desc",
    },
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