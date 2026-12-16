import { prisma } from "./config/prisma.js";

try {
  await prisma.$connect();
  console.log("Prisma connected successfully!");

  const tickets = await prisma.tickets.findMany();
  console.log("Tickets found:", tickets.length);
} catch (error) {
  console.error("Prisma connection failed:", error);
} finally {
  await prisma.$disconnect();
}