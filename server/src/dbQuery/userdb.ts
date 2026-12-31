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
      is_active: true,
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
      is_active: true,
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

export function getStaffById(staffId: number) {
  return prisma.users.findFirst({
    where: {
      id: staffId,
      role: "staff",
    },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      created_at: true,
      is_active: true,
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
      is_active: true,
    },
  });
}

export function checkForUserByEmail(email: string){
  return prisma.users.findUnique({
    where: { email: email },
  });
}

export function getUserById(userId: number){
  return prisma.users.findUnique({
    where: { id: userId },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      is_active: true,
    },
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

export function updateUserProfile(userId: number, data: {
    name: string;
    email: string;
    password_hash?: string;
  },
) {
  return prisma.users.update({
    where: {
      id: userId,
    },
    data,
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      created_at: true,
      is_active: true,
    },
  });
}

export async function deactivateUser(userId: number) {
  return prisma.$transaction(async (tx) => {
    const user = await tx.users.findFirst({
      where: {
        id: userId,
        role: {
          in: ["customer", "staff"],
        },
        is_active: true,
      },
      select: {
        id: true,
        role: true,
      },
    });

    if (!user) {
      return null;
    }

    if (user.role === "staff") {
      await tx.tickets.updateMany({
        where: {
          assigned_staff_id: userId,
        },
        data: {
          assigned_staff_id: null,
        },
      });
    }

    return tx.users.update({
      where: {
        id: userId,
      },
      data: {
        is_active: false,
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        is_active: true,
      },
    });
  });
}

export function restoreUser(userId: number) {
  return prisma.users.updateMany({
    where: {
      id: userId,
      role: {
        in: ["customer", "staff"],
      },
      is_active: false,
    },
    data: {
      is_active: true,
    },
  });
}

export async function getActiveStaffMembers() {
  return prisma.users.findMany({
    where: {
      role: "staff",
      is_active: true,
    },
    select: {
      id: true,
      name: true,
      email: true,
    },
    orderBy: {
      name: "asc",
    },
  });
}